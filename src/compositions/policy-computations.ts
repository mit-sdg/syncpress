import type { Field, Schema, Value } from "../concepts/configuring/configuring.ts";

const obj = (x: unknown): Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {};
const str = (x: unknown): string => typeof x === "string" && x.isWellFormed() ? x : "";
const list = (x: unknown): unknown[] => Array.isArray(x) ? x : [];
const s: Field = { type: "string" };
const req: Field = { type: "string", required: true };
const path = (value: string): Field => ({ type: "relativePath", default: value });
const map = (fields: Record<string, Field>): Schema => ({ type: "mapping", fields });
const section = (fields: Record<string, Field>): Schema => ({ ...map(fields), default: {} });
const dict = (additional: Field): Schema => ({ type: "mapping", additional, default: {} });
const flag = (value: boolean): Field => ({ type: "boolean", default: value });
const array = (value: Value[]): Field => ({ type: "list", default: value });
function syncpressConfigSchema(): Schema {
  return {
    ...map({
      site: { ...section({ basePath: { type: "directoryAddress", default: "/" }, origin: { type: "httpOrigin" } }), open: true },
      paths: section({ content: path("content"), templates: path("templates"), public: path("public"), assets: path("assets"), output: path("dist") }),
      defaults: { ...array([]), type: "list", items: map({ match: { type: "glob", required: true }, values: { type: "mapping", additional: true, required: true } }) },
      collections: dict(map({ match: req, sort: map({ by: s, order: { ...s, default: "asc" } }), where: { type: "mapping", additional: true } })),
      markdown: section({ extensions: array(["tables", "footnotes", "strikethrough", "autolinks"]), raw: flag(true), headingIds: flag(true), excerptSeparator: { ...s, default: "" } }),
      images: section({ widths: array([480, 960, 1440]), formats: array(["avif", "webp", "original"]) }),
      deploy: section({
        nojekyll: flag(false), requireNotFound: flag(false), sitemap: flag(false),
        redirects: dict(s),
        pagination: dict(map({ collection: req, perPage: { type: "number", required: true }, route: req, template: { ...s, default: "page.html" }, title: s })),
        feed: { ...map({ collection: req, path: path("feed.xml"), title: s, description: s }), disableable: true },
      }),
    }),
    dependencies: [{ when: ["deploy", "sitemap"], equals: true, requires: ["site", "origin"] }],
  };
}
const locateFailure = ({ section, entryKey, code }: { section: string; entryKey: string; code: string }): string[] => {
  switch (section) {
    case "markdown": return ["markdown", "extensions"];
    case "images": return ["images", code === "INVALID_WIDTHS" ? "widths" : "formats"];
    case "collections": return ["collections", entryKey, ...(({
      INVALID_SELECTOR: ["match"], INVALID_FIELD: ["sort", "by"], INVALID_DIRECTION: ["sort", "order"], INVALID_CONDITION: ["where"],
    } as Record<string, string[]>)[str(code)] ?? [])];
    case "deploy.redirects": return ["deploy", "redirects", entryKey];
    case "deploy.pagination": return ["deploy", "pagination", entryKey, ...(({
      INVALID_PER_PAGE: ["perPage"], INVALID_ROUTE_PATTERN: ["route"],
    } as Record<string, string[]>)[str(code)] ?? [])];
    default: return [];
  }
};
const condition = (entry: unknown) => {
  const value = obj(obj(entry).where);
  const field = str(value.field);
  const tests = ["equals", "contains", "exists"] as const;
  const selected = tests.filter((test) => Object.hasOwn(value, test));
  if (selected.length !== 1 || Object.keys(value).some((key) => key !== "field" && !tests.some((test) => test === key))) return { test: "exists" as const, field: "" };
  const test = selected[0]!;
  return test === "exists" ? { test, field: value.exists === true ? field : "" } : { test, field, value: value[test] as Value };
};
const identity = (kind: string, value: string) => JSON.stringify([kind, value]);
const trustedExcerpts = () => ({ wildcard: ["collections", "*", "*", "excerpt"] });
export const policyComputations = {
  syncpressConfigSchema,
  routeOwnerForFile: ({ file }: { file: string }) => identity("file", file),
  routeOwnerForRedirect: ({ redirect }: { redirect: string }) => identity("redirect", redirect),
  routeOwnerForPage: ({ page }: { page: string }) => identity("page", page),
  pageSubjectForFile: ({ file }: { file: string }) => identity("file-subject", file),
  pageSubjectForPage: ({ page }: { page: string }) => identity("page-subject", page),
  artifactClaimForOwner: ({ owner }: { owner: string }) => identity("owner-claim", owner),
  artifactClaimForRendition: ({ rendition }: { rendition: string }) => identity("rendition-claim", rendition),
  artifactClaimForNode: ({ node }: { node: string }) => identity("node-claim", node),
  trustedLayoutPaths: () => [["page", "content"], trustedExcerpts()],
  trustedBodyPaths: () => [trustedExcerpts()],
  hasSiteOrigin: ({ site }: { site: unknown }) => str(obj(site).origin) !== "",
  configuredPath: ({ paths, key }: { paths: unknown; key: string }) => str(obj(paths)[key]),
  excerptSeparator: ({ markdown }: { markdown: unknown }) => str(obj(markdown).excerptSeparator),
  hasRawExcerpt: ({ body, separator }: { body: string; separator: string }) => separator !== "" && body.includes(separator),
  deployFlag: ({ deploy, key }: { deploy: unknown; key: string }) => obj(deploy)[key] === true,
  hasConfiguredFeed: ({ deploy }: { deploy: unknown }) => Object.hasOwn(obj(deploy), "feed"),
  feedField: ({ deploy, key }: { deploy: unknown; key: string }) => str(obj(obj(deploy).feed)[key]),
  paginationField: ({ entry, key }: { entry: unknown; key: string }) => str(obj(entry)[key]),
  paginationSourcePath: ({ name, number }: { name: string; number: number }) => `[generated]/${name}/${number}`,
  asTextValue: ({ value }: { value: unknown }) => str(value),
  siteBasePath: ({ site }: { site: unknown }) => str(obj(site).basePath) || "/",
  siteOrigin: ({ site }: { site: unknown }) => str(obj(site).origin),
  markdownExtensions: ({ markdown }: { markdown: unknown }) => list(obj(markdown).extensions),
  markdownRaw: ({ markdown }: { markdown: unknown }) => obj(markdown).raw === true,
  markdownHeadingIds: ({ markdown }: { markdown: unknown }) => obj(markdown).headingIds === true,
  imageWidths: ({ images }: { images: unknown }) => list(obj(images).widths),
  imageFormats: ({ images }: { images: unknown }) => list(obj(images).formats),
  collectionSelector: ({ entry }: { entry: unknown }) => str(obj(entry).match),
  collectionDirection: ({ entry }: { entry: unknown }) => (str(obj(obj(entry).sort).order) || "asc") as "asc" | "desc",
  hasCollectionSort: ({ entry }: { entry: unknown }) => Object.hasOwn(obj(obj(entry).sort), "by"),
  collectionSort: ({ entry }: { entry: unknown }) => str(obj(obj(entry).sort).by),
  hasCollectionCondition: ({ entry }: { entry: unknown }) => Object.hasOwn(obj(entry), "where"),
  collectionCondition: ({ entry }: { entry: unknown }) => condition(entry),
  paginationPerPage: ({ entry }: { entry: unknown }) => Number(obj(entry).perPage),
  domainPolicyFailurePath: locateFailure,
  defaultRuleMatch: ({ entry }: { entry: unknown }) => str(obj(entry).match),
  defaultRuleValues: ({ entry }: { entry: unknown }) => obj(obj(entry).values),
  frontMatterRank: () => Number.MAX_SAFE_INTEGER,
  isStringLayerValue: ({ value }: { value: unknown }) => typeof value === "string" && value.isWellFormed(),
  asStringLayerValue: ({ value }: { value: unknown }) => str(value),
  selectRawExcerpt: ({ body, separator }: { body: string; separator: string }) => body.slice(0, body.indexOf(separator)),
  fallbackDiagnosticSource: ({ reported, fallback }: { reported: unknown; fallback: string }) => str(reported) || fallback,
  redirectDisplayLabel: ({ from }: { from: string }) => `redirect ${from}`,
  isAbsentDestination: ({ value }: { value: Value }) => value === null,
  isNonemptyBoundaryText: ({ value }: { value: Value }) => str(value) !== "",
  deploymentFailureYamlPath: ({ kind, key }: { kind: string; key: string }) => kind === "redirect" ? ["deploy", "redirects", key] : kind === "pagination" ? ["deploy", "pagination", key] : ["deploy", kind],
};
