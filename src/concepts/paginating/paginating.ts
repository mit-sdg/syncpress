export class PaginateSeriesNotFound extends Error {
  constructor() {
    super("There is no such pagination series.");
    this.name = "PaginateSeriesNotFound";
  }
}

export class PaginateInvalidItems extends Error {
  constructor() {
    super("Pagination items must be a dense list of item identities.");
    this.name = "PaginateInvalidItems";
  }
}

export class WithdrawSeriesNotFound extends Error {
  constructor() {
    super("There is no such pagination series.");
    this.name = "WithdrawSeriesNotFound";
  }
}

const addressEncoder = new TextEncoder();
const literalAddressCharacter = /^[A-Za-z0-9._~!$&'()*+,;=:@-]$/;
const forbiddenSegmentCharacter = /[\\/]/u;

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function isPathSegment(value: unknown): value is string {
  return isText(value) && value !== "" && value !== "." && value !== ".." &&
    value.normalize("NFC") === value && !forbiddenSegmentCharacter.test(value);
}

function encodeAddressSegment(segment: string): string {
  let encoded = "";
  for (const character of segment) {
    if (literalAddressCharacter.test(character)) encoded += character;
    else for (const byte of addressEncoder.encode(character)) encoded += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return encoded;
}

function isCanonicalAddress(value: unknown): value is string {
  if (!isText(value) || !value.startsWith("/") || value.startsWith("//")) return false;
  if (value === "/") return true;
  const directory = value.endsWith("/");
  const body = value.slice(1, directory ? -1 : value.length);
  if (body === "") return false;
  const segments: string[] = [];
  for (const encoded of body.split("/")) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(encoded);
    } catch {
      return false;
    }
    if (!isPathSegment(decoded) || encodeAddressSegment(decoded) !== encoded) return false;
    segments.push(decoded);
  }
  return directory || segments.at(-1) !== "index.html";
}

export type Items = string[];
type Declaration = {
  status: "declared" | "invalid";
  series?: string;
  changed?: boolean;
  code?: string;
  detail?: string;
};
type Series = { series: string; name: string; perPage: number; routePattern: string; paginated: boolean };
type Slice = { number: number; total: number; address: string; previous?: string; next?: string; items: Items };
type Page = Slice & { page: string };
type PageRow = Slice & { series: string; name: string };

function invalid(code: string, detail: string): Declaration {
  return { status: "invalid", code, detail };
}

function isRoutePattern(pattern: unknown): pattern is string {
  if (!isText(pattern) || pattern.split(":page").length !== 2) return false;
  // Check every possible leading digit, with and without a following digit.
  // The marker can supply one hex digit in an escape; extra digits must not
  // split a multi-byte UTF-8 escape sequence. A marker supplying both hex
  // digits cannot pass all the two-digit cases: %30 over-encodes a literal digit.
  for (let digit = 1; digit <= 9; digit += 1) {
    if (!isCanonicalAddress(pattern.replace(":page", String(digit))) ||
      !isCanonicalAddress(pattern.replace(":page", String(digit * 10)))) return false;
  }
  return true;
}

function copyItems(value: unknown): Items | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return undefined;
  const items: Items = [];
  for (let index = 0; index < value.length; index += 1) {
    const entry = Object.getOwnPropertyDescriptor(value, index);
    if (entry === undefined || !isText(entry.value)) return undefined;
    items.push(entry.value);
  }
  return items;
}

function seriesIdentity(name: string): string {
  return "series:" + JSON.stringify(name);
}

export class PaginatingConcept {
  readonly #series = new Map<string, Series>();
  readonly #pages = new Map<string, Page[]>();
  readonly #pageRows = new Map<string, PageRow>();

  constructor() {}

  declare({ name, perPage, routePattern }: { name: string; perPage: number; routePattern: string }): Declaration {
    if (!isText(name) || name === "") return invalid("INVALID_SERIES_NAME", "A series name must be nonempty well-formed text.");
    if (!Number.isSafeInteger(perPage) || perPage <= 0) return invalid("INVALID_PER_PAGE", "A page size must be a positive safe integer.");
    if (!isRoutePattern(routePattern)) return invalid("INVALID_ROUTE_PATTERN", "A route pattern must contain exactly one :page marker and expand to canonical routes.");
    const series = seriesIdentity(name);
    const existing = this.#series.get(series);
    if (existing?.perPage === perPage && existing.routePattern === routePattern) {
      return { status: "declared", series, changed: false };
    }
    this.#clearPages(series);
    this.#series.set(series, { series, name, perPage, routePattern, paginated: false });
    return { status: "declared", series, changed: true };
  }

  paginate({ series, items }: { series: string; items: Items }): { series: string; count: number } {
    const record = this.#series.get(series);
    if (record === undefined) throw new PaginateSeriesNotFound();
    const copy = copyItems(items);
    if (copy === undefined) throw new PaginateInvalidItems();
    const { name, perPage, routePattern } = record;
    const total = Math.max(1, Math.ceil(copy.length / perPage));
    const address = (number: number) => routePattern.replace(":page", String(number));
    const pages: Page[] = [];
    for (let number = 1; number <= total; number += 1) {
      pages.push({
        page: "page:" + JSON.stringify([series, number]),
        number, total, address: address(number),
        ...(number > 1 ? { previous: address(number - 1) } : {}),
        ...(number < total ? { next: address(number + 1) } : {}),
        items: copy.slice((number - 1) * perPage, number * perPage),
      });
    }
    this.#clearPages(series);
    this.#pages.set(series, pages);
    for (const { page, ...slice } of pages) this.#pageRows.set(page, { series, name, ...slice });
    record.paginated = true;
    return { series, count: total };
  }

  withdraw({ name }: { name: string }): { series: string; count: number } {
    if (!isText(name)) throw new WithdrawSeriesNotFound();
    const series = seriesIdentity(name);
    if (!this.#series.delete(series)) throw new WithdrawSeriesNotFound();
    return { series, count: this.#clearPages(series) };
  }

  _series({ name }: { name: string }): Omit<Series, "name">[] {
    if (!isText(name)) return [];
    const record = this.#series.get(seriesIdentity(name));
    if (record === undefined) return [];
    const { series, perPage, routePattern, paginated } = record;
    return [{ series, perPage, routePattern, paginated }];
  }

  _allSeries(): Series[] {
    return [...this.#series.values()]
      .sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)))
      .map((entry) => ({ ...entry }));
  }

  _pages({ series }: { series: string }): Page[] {
    return (this.#pages.get(series) ?? []).map((page) => ({ ...page, items: [...page.items] }));
  }

  _page({ page }: { page: string }): PageRow[] {
    const row = this.#pageRows.get(page);
    return row === undefined ? [] : [{ ...row, items: [...row.items] }];
  }

  #clearPages(series: string): number {
    const pages = this.#pages.get(series) ?? [];
    for (const { page } of pages) this.#pageRows.delete(page);
    this.#pages.delete(series);
    return pages.length;
  }
}
