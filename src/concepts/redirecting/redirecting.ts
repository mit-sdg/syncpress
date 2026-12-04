export class RemoveRedirectNotFound extends Error {
  constructor() {
    super("There is no redirect for this source route.");
    this.name = "RemoveRedirectNotFound";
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

type TargetKind = "local" | "external";
type Redirect = { redirect: string; from: string; to: string; targetKind: TargetKind };
type Declaration = {
  status: "declared" | "invalid";
  redirect?: string;
  targetKind?: TargetKind;
  changed?: boolean;
  code?: string;
  detail?: string;
};

function invalid(code: string, detail: string): Declaration {
  return { status: "invalid", code, detail };
}

function isExternalTarget(value: unknown): value is string {
  return isText(value) && /^https?:\/\/[^/?#]/i.test(value) &&
    !/[\s\\\u0000-\u001f\u007f<>"{}|^`]|%(?![0-9a-f]{2})/i.test(value) &&
    URL.canParse(value);
}

export class RedirectingConcept {
  readonly #bySource = new Map<string, Redirect>();
  readonly #byIdentity = new Map<string, Redirect>();

  constructor() {}

  declare({ from, to }: { from: string; to: string }): Declaration {
    if (!isCanonicalAddress(from)) {
      return invalid("INVALID_REDIRECT_SOURCE", "A redirect source must be a canonical site-absolute route.");
    }
    const targetKind = isCanonicalAddress(to) ? "local" : isExternalTarget(to) ? "external" : undefined;
    if (targetKind === undefined) {
      return invalid("INVALID_REDIRECT_TARGET", "A redirect target must be a canonical route or an absolute HTTP(S) URL.");
    }
    const existing = this.#bySource.get(from);
    if (existing !== undefined) {
      if (existing.to !== to) return invalid("DUPLICATE_REDIRECT", "This source route already has a different redirect.");
      return { status: "declared", redirect: existing.redirect, targetKind, changed: false };
    }
    let current: string | undefined = targetKind === "local" ? to : undefined;
    while (current !== undefined) {
      if (current === from) return invalid("REDIRECT_CYCLE", "This redirect would create a cycle.");
      const rule: Redirect | undefined = this.#bySource.get(current);
      current = rule?.targetKind === "local" ? rule.to : undefined;
    }

    const redirect = "redirect:" + JSON.stringify(from);
    const rule: Redirect = { redirect, from, to, targetKind };
    this.#bySource.set(from, rule);
    this.#byIdentity.set(redirect, rule);
    return { status: "declared", redirect, targetKind, changed: true };
  }

  remove({ from }: { from: string }): { redirect: string } {
    const rule = this.#bySource.get(from);
    if (rule === undefined) throw new RemoveRedirectNotFound();
    this.#bySource.delete(from);
    this.#byIdentity.delete(rule.redirect);
    return { redirect: rule.redirect };
  }

  clear(): { count: number } {
    const count = this.#bySource.size;
    this.#bySource.clear();
    this.#byIdentity.clear();
    return { count };
  }

  _redirect({ from }: { from: string }): { redirect: string; to: string; targetKind: TargetKind }[] {
    const rule = this.#bySource.get(from);
    if (rule === undefined) return [];
    const { redirect, to, targetKind } = rule;
    return [{ redirect, to, targetKind }];
  }

  _byId({ redirect }: { redirect: string }): { from: string; to: string; targetKind: TargetKind }[] {
    const rule = this.#byIdentity.get(redirect);
    if (rule === undefined) return [];
    const { from, to, targetKind } = rule;
    return [{ from, to, targetKind }];
  }

  _all(): Redirect[] {
    // Canonical addresses are ASCII, so code-unit order is UTF-8 order.
    return [...this.#bySource.keys()].sort().map((from) => ({ ...this.#bySource.get(from)! }));
  }
}
