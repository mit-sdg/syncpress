import { lstat, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const LOCATION_MISSING = "This required directory is missing.";
const LOCATION_NOT_DIRECTORY = "This required location must be a directory that is not a symbolic link.";
const LOCATION_UNRESOLVABLE = "This location could not be resolved.";

export class EstablishInvalidLocation extends Error {
  constructor() {
    super("A base directory path must be well-formed, nonempty text.");
    this.name = "EstablishInvalidLocation";
  }
}

export class InspectInvalidLocation extends Error {
  constructor() {
    super("A location name and path must be well-formed, nonempty text.");
    this.name = "InspectInvalidLocation";
  }
}

type Base = { path: string; real: string };
type ProblemCode = "LOCATION_MISSING" | "LOCATION_NOT_DIRECTORY" | "LOCATION_UNRESOLVABLE";
type BaseResult = { status: "grounded" | "problem"; path?: string; real?: string; code?: ProblemCode; detail?: string };
type Place = { place: string; path: string; real: string; contained: boolean; resolved: boolean };
type PlaceResult = {
  status: "admitted" | "problem"; place?: string; path?: string; real?: string; contained?: boolean; resolved?: boolean;
  code?: ProblemCode | "BASE_NOT_GROUNDED"; detail?: string;
};
type PlaceRecord = Place & { name: string };

function isLocationText(value: unknown): value is string {
  return typeof value === "string" && value !== "" && value.isWellFormed();
}

function errorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

/** Resolve existing ancestors, keeping only genuinely absent trailing segments. */
async function realPath(path: string): Promise<string> {
  const missing: string[] = [];
  let ancestor = path;
  for (;;) {
    try {
      await lstat(ancestor);
      break;
    } catch (error) {
      const parent = dirname(ancestor);
      if (errorCode(error) !== "ENOENT" || parent === ancestor) throw error;
      missing.push(basename(ancestor));
      ancestor = parent;
    }
  }
  return join(await realpath(ancestor), ...missing.reverse());
}

function contains(parent: string, child: string): boolean {
  const path = relative(parent, child);
  return path === "" || (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}

function placeIdentity(name: string): string {
  return `place:${JSON.stringify(name)}`;
}

/** Ground a host base and observe location containment and overlap. */
export class LocatingConcept {
  #base: Base | undefined;
  readonly #places = new Map<string, PlaceRecord>();
  #pending: Promise<void> = Promise.resolve();

  constructor() {}

  // Serialize base changes and admissions across filesystem awaits.
  #observe<Result>(operation: () => Promise<Result>): Promise<Result> {
    const result = this.#pending.then(operation);
    this.#pending = result.then(() => {}, () => {});
    return result;
  }

  establishBase({ path }: { path: string }): Promise<BaseResult> {
    return this.#observe(() => this.#establish(path));
  }

  async #establish(path: string): Promise<BaseResult> {
    if (!isLocationText(path)) throw new EstablishInvalidLocation();
    const absolute = resolve(path);

    let status: Awaited<ReturnType<typeof lstat>>;
    try {
      status = await lstat(absolute);
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT" || code === "ENOTDIR") {
        return { status: "problem" as const, code: "LOCATION_MISSING", detail: LOCATION_MISSING };
      }
      return { status: "problem" as const, code: "LOCATION_UNRESOLVABLE", detail: LOCATION_UNRESOLVABLE };
    }
    if (status.isSymbolicLink() || !status.isDirectory()) {
      return { status: "problem" as const, code: "LOCATION_NOT_DIRECTORY", detail: LOCATION_NOT_DIRECTORY };
    }

    let real: string;
    try {
      real = await realpath(absolute);
    } catch {
      return { status: "problem" as const, code: "LOCATION_UNRESOLVABLE", detail: LOCATION_UNRESOLVABLE };
    }
    if (this.#base?.path === absolute) return { status: "grounded" as const, path: absolute, real: this.#base.real };

    this.#base = { path: absolute, real };
    this.#places.clear();
    return { status: "grounded" as const, path: absolute, real };
  }

  inspectLocation({ name, path }: { name: string; path: string }): Promise<PlaceResult> {
    return this.#observe(() => this.#inspect(name, path));
  }

  async #inspect(name: string, path: string): Promise<PlaceResult> {
    const base = this.#base;
    if (base === undefined) return { status: "problem", code: "BASE_NOT_GROUNDED", detail: "No base directory has been grounded." };
    if (!isLocationText(name) || !isLocationText(path)) throw new InspectInvalidLocation();

    const absolute = resolve(base.path, path);
    let real: string;
    try {
      real = await realPath(absolute);
    } catch {
      return { status: "problem" as const, code: "LOCATION_UNRESOLVABLE", detail: LOCATION_UNRESOLVABLE };
    }
    const existing = this.#places.get(name);
    if (existing?.path === absolute && existing.real === real) return this.#answer(existing);

    const record: PlaceRecord = {
      place: placeIdentity(name),
      name,
      path: absolute,
      real,
      contained: contains(base.path, absolute),
      resolved: contains(base.real, real),
    };
    this.#places.set(name, record);
    return this.#answer(record);
  }

  #answer({ place, path, real, contained, resolved }: PlaceRecord) {
    return { status: "admitted" as const, place, path, real, contained, resolved };
  }

  #record(place: string): PlaceRecord | undefined {
    for (const record of this.#places.values()) if (record.place === place) return record;
    return undefined;
  }

  _base(): { path: string; real: string }[] {
    return this.#base === undefined ? [] : [{ ...this.#base }];
  }

  _place({ place }: { place: string }): { name: string; path: string; real: string; contained: boolean; resolved: boolean }[] {
    const record = this.#record(place);
    return record === undefined
      ? []
      : [{ name: record.name, path: record.path, real: record.real, contained: record.contained, resolved: record.resolved }];
  }

  _named({ name }: { name: string }): { place: string }[] {
    const record = this.#places.get(name);
    return record === undefined ? [] : [{ place: record.place }];
  }

  _overlapping({ place, other }: { place: string; other: string }): { overlapping: boolean } {
    const left = this.#record(place);
    const right = this.#record(other);
    if (left === undefined || right === undefined) return { overlapping: false };
    return { overlapping: contains(left.real, right.real) || contains(right.real, left.real) };
  }
}
