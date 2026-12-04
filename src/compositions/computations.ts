import { basename, dirname, isAbsolute, join, normalize } from "node:path";
import picomatch from "picomatch";
import { syncpressSessionComputations } from "./command-line.ts";
import { atomFeedSource, cardAddress, cardSummary, cardTitle, feedEntryUpdated, paginationBodySource, redirectHtmlDocument, sitemapXmlSource, textOr } from "./deployment-computations.ts";
import { policyComputations } from "./policy-computations.ts";

type AddressKind = "relative" | "absolute" | "external" | "fragment";
type ParsedAddress = { address: string; segments: string[]; directory: boolean };
type PathStatus = "canonical" | "outside" | "invalid";
type PageRenderingSelection =
  | { profile: string; template: string }
  | { error: "INVALID_PROFILE" | "INVALID_TEMPLATE" | "UNKNOWN_SOURCE"; detail: string };

const encoder = new TextEncoder();
const forbiddenSegmentCharacter = /[\\/\u0000-\u001f\u007f]/u;
const literalAddressCharacter = /^[A-Za-z0-9._~!$&'()*+,;=:@-]$/;
const scheme = /^[a-z][a-z\d+.-]*:/i;
const literalReferenceCharacter = /^[A-Za-z0-9._~!$&'()*+,;=:@/?#-]$/;
const hexadecimalDigit = /^[A-Fa-f0-9]$/;
const unsafeUnicodeReferenceCharacter = /[\p{Cc}\p{Cf}\p{Zs}\p{Zl}\p{Zp}]/u;
const portableGlobOptions = {
  basename: false,
  contains: false,
  debug: true,
  dot: true,
  fastpaths: false,
  keepQuotes: false,
  nobrace: false,
  nobracket: false,
  nocase: false,
  noextglob: false,
  noglobstar: false,
  nonegate: true,
  posix: true,
  strictBrackets: true,
  strictSlashes: true,
  windows: false,
} as const;

/** Compile one selector under Syncpress's shared portable glob value contract. */
export function compilePortableGlob(pattern: string): (path: string) => boolean {
  const matcher = picomatch(pattern, portableGlobOptions, true);
  if (matcher.state.quotes !== 0) throw new SyntaxError("Unterminated quoted run");
  return matcher;
}

export function isPortableGlob(value: unknown): value is string {
  if (typeof value !== "string" || !value.isWellFormed()) return false;
  try {
    compilePortableGlob(value);
    return true;
  } catch {
    return false;
  }
}

export const portableGlobMatches = (() => {
  // Fixed options make compiled matchers reusable across builds. Bound memory
  // because projects can supply arbitrarily many different default globs.
  const cache = new Map<string, (path: string) => boolean>();
  const limit = 256;
  return (pattern: unknown, path: unknown): boolean | undefined => {
    if (typeof pattern !== "string" || typeof path !== "string") return undefined;
    try {
      let matcher = cache.get(pattern);
      if (matcher === undefined) {
        matcher = compilePortableGlob(pattern);
        if (cache.size === limit) cache.delete(cache.keys().next().value!);
        cache.set(pattern, matcher);
      }
      return matcher(path);
    } catch {
      return undefined;
    }
  };
})();

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

export function selectPageRendering(path: unknown, data: unknown): PageRenderingSelection {
  const build = isRecord(data) && isRecord(data.build) ? data.build : undefined;
  let profile: string;
  if (build !== undefined && Object.hasOwn(build, "markup")) {
    if (!isText(build.markup)) {
      return { error: "INVALID_PROFILE", detail: "A selected rendering profile must be well-formed text." };
    }
    profile = build.markup;
  } else if (typeof path === "string" && path.endsWith(".md")) profile = "markdown";
  else if (typeof path === "string" && path.endsWith(".html")) profile = "verbatim";
  else return { error: "UNKNOWN_SOURCE", detail: "A page source must select a profile or use a supported extension." };

  if (build !== undefined && Object.hasOwn(build, "template") && !isText(build.template)) {
    return { error: "INVALID_TEMPLATE", detail: "A selected rendering template must be well-formed text." };
  }
  return { profile, template: build !== undefined && Object.hasOwn(build, "template") ? build.template as string : "page.html" };
}

function isPathSegment(value: unknown): value is string {
  return isText(value) && value !== "" && value !== "." && value !== ".." &&
    value.normalize("NFC") === value && !forbiddenSegmentCharacter.test(value);
}

function pathStatus(path: unknown): PathStatus {
  if (typeof path !== "string" || path === "") return "invalid";
  if (path.startsWith("/")) return "outside";
  let depth = 0;
  let canonical = true;
  for (const segment of path.split("/")) {
    if (segment === "..") {
      if (depth === 0) return "outside";
      depth -= 1;
      canonical = false;
    } else if (segment === ".") {
      canonical = false;
    } else {
      if (!isPathSegment(segment)) return "invalid";
      depth += 1;
    }
  }
  return canonical ? "canonical" : "invalid";
}

function isDirectoryPath(prefix: unknown): prefix is string {
  return prefix === "" || pathStatus(prefix) === "canonical";
}

function pathSegments(path: unknown): string[] | undefined {
  return typeof path === "string" && pathStatus(path) === "canonical" ? path.split("/") : undefined;
}

function joinPath(prefix: unknown, name: unknown): string | undefined {
  return isDirectoryPath(prefix) && isPathSegment(name) ? (prefix === "" ? name : `${prefix}/${name}`) : undefined;
}

function encodeSegment(segment: string): string {
  let encoded = "";
  for (const character of segment) {
    if (literalAddressCharacter.test(character)) encoded += character;
    else for (const byte of encoder.encode(character)) encoded += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return encoded;
}

function decodeSegment(segment: string): string | undefined {
  try {
    const decoded = decodeURIComponent(segment);
    return isPathSegment(decoded) && encodeSegment(decoded) === segment ? decoded : undefined;
  } catch {
    return undefined;
  }
}

function parseAddress(address: unknown): ParsedAddress | undefined {
  if (!isText(address) || !address.startsWith("/") || address.startsWith("//")) return undefined;
  if (address === "/") return { address, segments: [], directory: true };
  const directory = address.endsWith("/");
  const body = address.slice(1, directory ? -1 : address.length);
  if (body === "") return undefined;
  const segments: string[] = [];
  for (const encoded of body.split("/")) {
    const decoded = decodeSegment(encoded);
    if (decoded === undefined) return undefined;
    segments.push(decoded);
  }
  return !directory && segments.at(-1) === "index.html" ? undefined : { address, segments, directory };
}

function stripExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return name;
  const stem = name.slice(0, dot);
  return isPathSegment(stem) ? stem : name;
}

function deriveAddress(path: unknown): string | undefined {
  const segments = pathSegments(path);
  if (segments === undefined) return undefined;
  const leaf = stripExtension(segments.at(-1)!);
  if (leaf === "index") segments.pop();
  else segments[segments.length - 1] = leaf;
  return segments.length === 0 ? "/" : `/${segments.map(encodeSegment).join("/")}/`;
}

function addressOutputPath(address: unknown): string | undefined {
  const parsed = parseAddress(address);
  if (parsed === undefined) return undefined;
  const segments = [...parsed.segments];
  if (parsed.directory) segments.push("index.html");
  return segments.join("/");
}

function outputPathAddress(path: unknown): string | undefined {
  const segments = pathSegments(path);
  if (segments === undefined) return undefined;
  const directory = segments.at(-1) === "index.html";
  if (directory) segments.pop();
  if (segments.length === 0) return "/";
  return `/${segments.map(encodeSegment).join("/")}${directory ? "/" : ""}`;
}

function targetKind(target: unknown): AddressKind | undefined {
  if (!isText(target)) return undefined;
  if (target.startsWith("#")) return "fragment";
  if (target.startsWith("//") || scheme.test(target)) return "external";
  if (target.startsWith("/")) return "absolute";
  return "relative";
}

function hasSafeReferenceSpelling(target: string): boolean {
  for (let index = 0; index < target.length; index += 1) {
    const character = target[index]!;
    if (character === "%") {
      if (!hexadecimalDigit.test(target[index + 1] ?? "") || !hexadecimalDigit.test(target[index + 2] ?? "")) return false;
      index += 2;
      continue;
    }
    const codePoint = target.codePointAt(index)!;
    const scalar = String.fromCodePoint(codePoint);
    if (codePoint <= 0x7f ? !literalReferenceCharacter.test(scalar) : unsafeUnicodeReferenceCharacter.test(scalar)) return false;
    if (codePoint > 0xffff) index += 1;
  }
  return true;
}

function suffixStart(target: string): number {
  const query = target.indexOf("?");
  const fragment = target.indexOf("#");
  if (query === -1) return fragment;
  if (fragment === -1) return query;
  return Math.min(query, fragment);
}

/** The path portion of one site-absolute reference, without query or fragment. */
export function absoluteReferencePath(target: unknown): string | undefined {
  if (!isText(target) || targetKind(target) !== "absolute") return undefined;
  const start = suffixStart(target);
  return start === -1 ? target : target.slice(0, start);
}

/** The canonical route named by a site-absolute reference, when it names one. */
export function absoluteReferenceAddress(target: unknown): string | undefined {
  const path = absoluteReferencePath(target);
  return parseAddress(path)?.address;
}

/** The exact emitted path named by a site-absolute reference, including explicit index.html paths. */
export function absoluteReferenceOutputPath(target: unknown): string | undefined {
  const path = absoluteReferencePath(target);
  if (path === undefined) return undefined;
  if (path === "/") return "index.html";
  const directory = path.endsWith("/");
  const body = path.slice(1, directory ? -1 : path.length);
  if (body === "") return undefined;
  const segments: string[] = [];
  for (const encoded of body.split("/")) {
    const decoded = decodeSegment(encoded);
    if (decoded === undefined) return undefined;
    segments.push(decoded);
  }
  return `${segments.join("/")}${directory ? "/index.html" : ""}`;
}

function resolvedContentRelativePath(sourcePath: unknown, target: unknown): string | undefined {
  if (!isText(sourcePath) || pathStatus(sourcePath) !== "canonical" || !isText(target) || targetKind(target) !== "relative") return undefined;
  const start = suffixStart(target);
  const referencePath = start === -1 ? target : target.slice(0, start);
  if (referencePath === "" || referencePath.endsWith("/")) return undefined;

  const segments = sourcePath.split("/").slice(0, -1);
  for (const encoded of referencePath.split("/")) {
    let segment: string;
    try {
      segment = decodeURIComponent(encoded);
    } catch {
      return undefined;
    }
    if (segment === ".") continue;
    if (segment === "..") {
      if (segments.length === 0) return undefined;
      segments.pop();
      continue;
    }
    if (!isPathSegment(segment)) return undefined;
    segments.push(segment);
  }
  return segments.length === 0 ? undefined : segments.join("/");
}

/** Project a missing content-relative reference to the URL it would have had if produced. */
export function prospectiveLocalReferenceAddress(sourcePath: unknown, target: unknown): string | undefined {
  const path = resolvedContentRelativePath(sourcePath, target);
  if (path === undefined) return undefined;
  const replacement = path.endsWith(".md") || path.endsWith(".html") ? deriveAddress(path) : outputPathAddress(path);
  return replacement === undefined ? undefined : retargetReference(replacement, target);
}

function isSafeRelativeReference(target: unknown): target is string {
  if (!isText(target) || targetKind(target) !== "relative" || !hasSafeReferenceSpelling(target)) return false;
  const fragment = target.indexOf("#");
  if (fragment !== -1 && target.indexOf("#", fragment + 1) !== -1) return false;
  const start = suffixStart(target);
  const path = start === -1 ? target : target.slice(0, start);
  const slash = path.indexOf("/");
  return !path.slice(0, slash === -1 ? path.length : slash).includes(":");
}

function retargetReference(replacement: unknown, original: unknown): string | undefined {
  const parsed = parseAddress(replacement);
  if (parsed === undefined || !isSafeRelativeReference(original)) return undefined;
  const start = suffixStart(original);
  return start === -1 ? parsed.address : `${parsed.address}${original.slice(start)}`;
}

export function projectSiteUrl(base: unknown, target: unknown): string | undefined {
  const parsedBase = parseAddress(base);
  if (parsedBase?.directory !== true || !isText(target) || absoluteReferenceOutputPath(target) === undefined || !hasSafeReferenceSpelling(target)) return undefined;
  return parsedBase.address === "/" ? target : `${parsedBase.address.slice(0, -1)}${target}`;
}

export function projectAbsoluteSiteUrl(base: unknown, origin: unknown, address: unknown): string | undefined {
  const parsed = parseAddress(address);
  if (!isText(origin) || parsed === undefined) return undefined;
  const projected = projectSiteUrl(base, parsed.address);
  if (projected === undefined) return undefined;
  try {
    const url = new URL(projected, origin);
    return url.origin === origin && (url.protocol === "http:" || url.protocol === "https:") ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const textOrEmpty = (value: string | undefined): string => value ?? "";

export function publicationTransactionPrefix(destination: unknown): string {
  // Locating and Installing supply absolute native paths; never resolve an
  // input against the process working directory from a pure computation.
  if (!isText(destination) || !isAbsolute(destination) || destination.includes("\0")) return "";
  const path = normalize(destination);
  const name = basename(path);
  return name === "" ? "" : join(dirname(path), `.${name}.installing-`);
}

/** Pure calculations available to portable Syncpress composition. */
export const syncpressComputations = {
  publicationTransactionPrefix: ({ destination }: { destination: unknown }) => publicationTransactionPrefix(destination),
  deriveAddress: ({ path }: { path: string }) => textOrEmpty(deriveAddress(path)),
  addressOutputPath: ({ address }: { address: string }) => textOrEmpty(addressOutputPath(address)),
  outputPathAddress: ({ path }: { path: string }) => textOrEmpty(outputPathAddress(path)),
  retargetReference: ({ replacement, original }: { replacement: string; original: string }) => textOrEmpty(retargetReference(replacement, original)),
  projectSiteUrl: ({ base, target }: { base: string; target: string }) => textOrEmpty(projectSiteUrl(base, target)),
  projectAbsoluteSiteUrl: ({ base, origin, address }: { base: string; origin: string; address: string }) => textOrEmpty(projectAbsoluteSiteUrl(base, origin, address)),
  absoluteReferencePath: ({ target }: { target: string }) => textOrEmpty(absoluteReferencePath(target)),
  absoluteReferenceAddress: ({ target }: { target: string }) => textOrEmpty(absoluteReferenceAddress(target)),
  absoluteReferenceOutputPath: ({ target }: { target: string }) => textOrEmpty(absoluteReferenceOutputPath(target)),
  prospectiveLocalReferenceAddress: ({ sourcePath, target }: { sourcePath: string; target: string }) => textOrEmpty(prospectiveLocalReferenceAddress(sourcePath, target)),
  joinPath: ({ prefix, name }: { prefix: string; name: string }) => textOrEmpty(joinPath(prefix, name)),
  ...syncpressSessionComputations,
  ...policyComputations,
  patternMatches: ({ pattern, path }: { pattern: string; path: string }) => portableGlobMatches(pattern, path) === true,
  targetKind: ({ target }: { target: string }) => targetKind(target) ?? "relative",
  pageSelectionValid: ({ path, data }: { path: string; data: unknown }) => "profile" in selectPageRendering(path, data),
  selectPageProfile: ({ path, data }: { path: string; data: unknown }) => { const s = selectPageRendering(path, data); return "profile" in s ? s.profile : ""; },
  pageSelectionError: ({ path, data }: { path: string; data: unknown }) => { const s = selectPageRendering(path, data); return "error" in s ? s.error : ""; },
  pageSelectionErrorDetail: ({ path, data }: { path: string; data: unknown }) => { const s = selectPageRendering(path, data); return "error" in s ? s.detail : ""; },
  selectPageTemplate: ({ data }: { data: unknown }) => { const value = isRecord(data) && isRecord(data.build) ? data.build.template : undefined; return isText(value) ? value : "page.html"; },
  redirectHtmlDocument, atomFeedSource, cardAddress, cardSummary, cardTitle, feedEntryUpdated, paginationBodySource, sitemapXmlSource, textOr,
};
