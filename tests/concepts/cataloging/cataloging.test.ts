import { expect, test } from "bun:test";
import {
  CatalogingConcept,
  IndexCatalogNotFound,
  IndexInvalidText,
  RemoveCatalogNotFound,
  UnindexNotIncluded,
  type CatalogCondition,
  type NormalizedValue,
} from "@concepts/cataloging/cataloging.ts";
import { cataloging as registration } from "@concepts/cataloging/registry.ts";

function declared(result: ReturnType<CatalogingConcept["declare"]>) {
  const { catalog, changed } = result;
  if (result.status !== "declared" || catalog === undefined || changed === undefined) throw new Error(result.detail);
  return { ...result, catalog, changed };
}

function declare(
  cataloging: CatalogingConcept,
  name = "favorites",
  direction: "asc" | "desc" = "asc",
  sort: string | null = "data.score",
  condition: CatalogCondition | null = null,
) {
  return declared(cataloging.declare({ name, selector: "**/*", direction, sort, condition })).catalog;
}

function index(
  cataloging: CatalogingConcept,
  catalog: string,
  item: string,
  value: unknown,
  tiebreak = item,
  extra: Record<string, unknown> = {},
) {
  return cataloging.index({ catalog, item, path: tiebreak, tiebreak, card: { data: { score: value }, ...extra } });
}

function items(cataloging: CatalogingConcept, catalog: string): string[] {
  return cataloging._entries({ catalog }).map(({ item }) => item);
}

test("its principle: policies admit complete cards, derive order, and reconcile re-indexing", () => {
  const cataloging = new CatalogingConcept();
  const newest = declare(cataloging, "newest", "desc", "data.date");
  const featured = declare(cataloging, "featured", "asc", "data.title", {
    test: "equals",
    field: "data.featured",
    value: true,
  });
  const first = { data: { title: "First", date: "2026-01-01", featured: true } };
  const second = { data: { title: "Second", date: "2026-02-01", featured: false } };

  expect(cataloging.index({ catalog: newest, item: "first", path: "first", tiebreak: "first", card: first })).toMatchObject({
    status: "indexed",
    changed: true,
  });
  cataloging.index({ catalog: newest, item: "second", path: "second", tiebreak: "second", card: second });
  expect(items(cataloging, newest)).toEqual(["second", "first"]);
  expect(cataloging.index({ catalog: featured, item: "first", path: "first", tiebreak: "first", card: first })).toMatchObject({
    status: "indexed",
    changed: true,
  });
  expect(cataloging.index({ catalog: featured, item: "second", path: "second", tiebreak: "second", card: second })).toMatchObject({
    status: "excluded",
    changed: false,
  });
  expect(cataloging.index({
    catalog: featured,
    item: "first",
    path: "first",
    tiebreak: "first",
    card: { data: { ...first.data, featured: false } },
  })).toMatchObject({ status: "excluded", changed: true });
  expect(items(cataloging, featured)).toEqual([]);
});

test("declarations validate the complete policy in order and retain stable identities", () => {
  const cataloging = new CatalogingConcept();
  const policy = { name: "scores", selector: "**/*", direction: "asc", sort: "data.score", condition: null };
  const first = declared(cataloging.declare(policy));
  const catalog = first.catalog;
  index(cataloging, catalog, "low", 1);
  index(cataloging, catalog, "high", 2);

  expect(cataloging.declare(policy)).toEqual({ status: "declared", catalog, changed: false });
  expect(cataloging.declare({ ...policy, direction: "desc" })).toEqual({ status: "declared", catalog, changed: true });
  expect(items(cataloging, catalog)).toEqual(["high", "low"]);

  const accessor = Object.defineProperty({ test: "exists" }, "field", { enumerable: true, get() { throw new Error("called"); } });
  const proxy = new Proxy({ test: "exists", field: "data.score" }, {});
  const badCases = [
    [{ name: "", selector: "" }, "INVALID_CATALOG_NAME"],
    [{ name: "\ud800" }, "INVALID_CATALOG_NAME"],
    [{ selector: "", direction: "sideways" }, "INVALID_SELECTOR"],
    [{ direction: "sideways", sort: "data..score" }, "INVALID_DIRECTION"],
    [{ sort: "data..score", condition: {} }, "INVALID_FIELD"],
    [{ condition: { test: "exists", field: "data.score", value: true } }, "INVALID_CONDITION"],
    [{ condition: accessor }, "INVALID_CONDITION"],
    [{ condition: proxy }, "INVALID_CONDITION"],
  ] as const;
  for (const [change, code] of badCases) {
    const result = cataloging.declare({ ...policy, ...change });
    if (result.status !== "invalid") throw new Error("Invalid policy accepted");
    expect(result).toEqual({ status: "invalid", code, detail: expect.any(String) });
    expect(cataloging._named({ name: "scores" })).toEqual([
      { catalog, selector: "**/*", direction: "desc", sort: "data.score", condition: null },
    ]);
    expect(items(cataloging, catalog)).toEqual(["high", "low"]);
  }
});

test("portable selectors track inclusion and clear evaluations only on changed policy", () => {
  const cataloging = new CatalogingConcept();
  const policy = { name: "posts", selector: "posts/**/*.md", direction: "asc", sort: null, condition: null };
  const catalog = declared(cataloging.declare(policy)).catalog;
  const indexPath = (item: string, path: string) => cataloging.index({ catalog, item, path, tiebreak: path, card: { title: item } });
  const indexed = indexPath("post", "posts/.draft.md");
  if (indexed.status !== "indexed" || indexed.entry === undefined) throw new Error("Expected dotfiles to match");
  expect(indexed).toEqual({ status: "indexed", entry: expect.any(String), changed: true });
  expect(indexPath("post", "posts/.draft.md")).toEqual({ ...indexed, changed: false });
  expect(indexPath("page", "about.md")).toEqual({ status: "excluded", changed: false });
  expect(indexPath("caps", "posts/nested/UPPER.MD")).toEqual({ status: "excluded", changed: false });
  expect(indexPath("nested", "posts/nested/example.md")).toMatchObject({ status: "indexed", changed: true });
  expect(indexPath("prefix", "other/posts/.draft.md")).toEqual({ status: "excluded", changed: false });
  expect(cataloging._evaluated({ catalog, item: "post" })).toEqual([{ included: true }]);
  expect(cataloging._evaluated({ catalog, item: "page" })).toEqual([{ included: false }]);
  expect(() => cataloging.unindex({ catalog, item: "page" })).toThrow(UnindexNotIncluded);
  expect(cataloging._evaluated({ catalog, item: "page" })).toEqual([{ included: false }]);
  expect(cataloging.declare({ ...policy })).toEqual({ status: "declared", catalog, changed: false });
  expect(cataloging._evaluated({ catalog, item: "post" })).toEqual([{ included: true }]);

  expect(cataloging.declare({ ...policy, direction: "desc" })).toEqual({ status: "declared", catalog, changed: true });
  expect(cataloging._evaluated({ catalog, item: "post" })).toEqual([]);
  expect(cataloging._evaluated({ catalog, item: "page" })).toEqual([]);
  expect(cataloging._entries({ catalog })).toContainEqual({ entry: indexed.entry, item: "post", card: { title: "post" } });
  expect(indexPath("post", "posts/.draft.md")).toEqual({ ...indexed, changed: false });
  expect(cataloging._evaluated({ catalog, item: "post" })).toEqual([{ included: true }]);

  expect(cataloging.declare({ ...policy, selector: "notes/**" })).toEqual({ status: "declared", catalog, changed: true });
  expect(cataloging._entries({ catalog })).toEqual([]);
  for (const selector of ["posts/**{", "!posts/**", "/posts/**", "posts//**", "../posts/**", "posts\\**"]) {
    expect(cataloging.declare({ ...policy, selector })).toMatchObject({ status: "invalid", code: "INVALID_SELECTOR" });
  }
  expect(cataloging._named({ name: "posts" })[0]?.selector).toBe("notes/**");

  cataloging.declare({ ...policy, selector: "**" });
  expect(cataloging._entries({ catalog })).toEqual([]);
  expect(indexPath("post", "posts/.draft.md")).toEqual(indexed);
});

test("equals, contains, and exists use safe own-property field traversal", () => {
  const cataloging = new CatalogingConcept();
  const policies: Array<[string, CatalogCondition, boolean]> = [
    ["equals", { test: "equals", field: "data.metadata", value: { first: 1, second: 2 } }, true],
    ["contains-list", { test: "contains", field: "data.topics", value: { name: "semantics" } }, true],
    ["contains-text", { test: "contains", field: "data.title", value: "Design" }, true],
    ["exists", { test: "exists", field: "data.empty" }, true],
    ["missing", { test: "exists", field: "data.missing" }, false],
  ];
  const card = {
    data: {
      metadata: { second: 2, first: 1 },
      topics: ["compilers", { name: "semantics" }],
      title: "Compiler Design",
      empty: null,
    },
  };

  for (const [name, condition, included] of policies) {
    const catalog = declare(cataloging, name, "asc", null, condition);
    expect(cataloging.index({ catalog, item: "page", path: "page", tiebreak: "page", card }).status).toBe(included ? "indexed" : "excluded");
  }
});

test("ascending and descending order every value kind and leave missing fields last", () => {
  const cataloging = new CatalogingConcept();
  const ascending = declare(cataloging, "ascending");
  const descending = declare(cataloging, "descending", "desc");
  const values: [string, NormalizedValue | undefined][] = [
    ["null", null],
    ["false", false],
    ["true", true],
    ["negative", -2],
    ["positive", 4],
    ["text-a", "a"],
    ["text-accent", "é"],
    ["empty-list", []],
    ["null-list", [null]],
    ["empty-record", {}],
    ["null-record", { a: null }],
    ["missing", undefined],
  ];
  for (const [item, value] of [...values].reverse()) {
    const card = value === undefined ? { data: {} } : { data: { score: value } };
    cataloging.index({ catalog: ascending, item, path: item, tiebreak: item, card });
    cataloging.index({ catalog: descending, item, path: item, tiebreak: item, card });
  }

  const expected = values.map(([item]) => item);
  expect(items(cataloging, ascending)).toEqual(expected);
  expect(items(cataloging, descending)).toEqual([...expected.slice(0, -1)].reverse().concat("missing"));
});

test("tiebreak and item identity make order arrival-independent in both directions", () => {
  for (const direction of ["asc", "desc"] as const) {
    const cataloging = new CatalogingConcept();
    const catalog = declare(cataloging, direction, direction);
    index(cataloging, catalog, "é", 1, "same");
    index(cataloging, catalog, "b", 1, "same");
    index(cataloging, catalog, "a", 1, "same");
    expect(items(cataloging, catalog)).toEqual(["a", "b", "é"]);
  }
});

test("records normalize, inputs and query results clone, and arbitrary catalog names stay safe", () => {
  const cataloging = new CatalogingConcept();
  const constructor = declare(cataloging, "constructor");
  const proto = declare(cataloging, "__proto__");
  const score = { ranks: [1, 2] };
  const card = { data: { score }, details: { labels: ["kept"] } };
  cataloging.index({ catalog: constructor, item: "one", path: "one", tiebreak: "one", card });
  cataloging.index({ catalog: proto, item: "two", path: "two", tiebreak: "two", card: { data: { score: 1 } } });
  score.ranks.push(3);
  card.details.labels[0] = "changed";

  const observed = cataloging._entries({ catalog: constructor })[0]!.card;
  expect(observed).toEqual({ data: { score: { ranks: [1, 2] } }, details: { labels: ["kept"] } });
  (observed.details as { labels: string[] }).labels.push("changed");
  expect(cataloging._entries({ catalog: constructor })[0]!.card).toEqual({
    data: { score: { ranks: [1, 2] } },
    details: { labels: ["kept"] },
  });
  const record = cataloging._record().catalogs;
  expect(Object.keys(record)).toEqual(["__proto__", "constructor"]);
  expect(Object.hasOwn(record, "__proto__")).toBe(true);
});

test("invalid cards, proxies, cycles, and malformed text leave entries and evaluations unchanged", () => {
  const cataloging = new CatalogingConcept();
  const catalog = declare(cataloging);
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  const proxy = new Proxy({}, {});
  const accessor = Object.defineProperty({}, "bad", { enumerable: true, get() { throw new Error("called"); } });
  index(cataloging, catalog, "kept", 1);
  for (const invalid of [undefined, NaN, Infinity, 1n, new Date(), new Array(1), cyclic, proxy, accessor, "\ud800"]) {
    expect(index(cataloging, catalog, "kept", invalid)).toEqual({
      status: "invalid", code: "INVALID_CARD", detail: expect.any(String),
    });
    expect(cataloging._evaluated({ catalog, item: "kept" })).toEqual([{ included: true }]);
  }
  for (const input of [{ path: "\ud800", tiebreak: "" }, { path: "", tiebreak: "\ud800" }]) {
    expect(() => cataloging.index({ catalog, item: "kept", card: {}, ...input })).toThrow(IndexInvalidText);
  }
  expect(() => cataloging.index({ catalog: "missing", item: "kept", path: "\ud800", tiebreak: "", card: [] })).toThrow(IndexCatalogNotFound);
  expect(cataloging._entries({ catalog })).toMatchObject([{ item: "kept", card: { data: { score: 1 } } }]);
});

test("unindex, catalog removal, withdrawal, reset, memberships, and positions cover the lifecycle", () => {
  expect(CatalogingConcept.length).toBe(0);
  const cataloging = new CatalogingConcept();
  expect(cataloging._catalogs()).toEqual([]);
  expect(cataloging._record()).toEqual({ catalogs: {} });
  expect(cataloging._named({ name: "missing" })).toEqual([]);
  expect(cataloging._entries({ catalog: "unknown" })).toEqual([]);
  expect(cataloging._membership({ item: "shared" })).toEqual([]);
  expect(cataloging._position({ catalog: "unknown", item: "shared" })).toEqual([]);
  expect(cataloging._evaluated({ catalog: "unknown", item: "shared" })).toEqual([]);

  const second = declare(cataloging, "second", "asc", null);
  const first = declare(cataloging, "first", "asc", "data.score", { test: "exists", field: "data.score" });
  const initial = index(cataloging, first, "shared", 1);
  const other = index(cataloging, second, "shared", 1);
  if (initial.status !== "indexed" || initial.entry === undefined || other.status !== "indexed" || other.entry === undefined) throw new Error("Expected indexing");
  const { entry } = initial;
  index(cataloging, second, "kept", 2);
  cataloging.index({ catalog: first, item: "excluded", path: "path", tiebreak: "", card: {} });
  expect(cataloging._membership({ item: "shared" })).toEqual([
    { entry, catalog: first, name: "first" }, { entry: other.entry, catalog: second, name: "second" },
  ]);
  expect(cataloging._catalogs().map(({ name }) => name)).toEqual(["first", "second"]);
  expect(cataloging._position({ catalog: first, item: "shared" })).toEqual([{ index: 0 }]);
  expect(cataloging._position({ catalog: second, item: "shared" })).toEqual([{ index: 1 }]);
  expect(cataloging.unindex({ catalog: first, item: "shared" })).toEqual({ entry });
  expect(cataloging._evaluated({ catalog: first, item: "shared" })).toEqual([]);
  expect(() => cataloging.unindex({ catalog: first, item: "shared" })).toThrow(UnindexNotIncluded);
  expect(cataloging.removeCatalog({ name: "first" })).toEqual({ catalog: first, count: 0 });
  expect(cataloging._evaluated({ catalog: first, item: "excluded" })).toEqual([]);
  expect(() => cataloging.removeCatalog({ name: "first" })).toThrow(RemoveCatalogNotFound);
  expect(() => cataloging.removeCatalog({ name: "\ud800" })).toThrow(RemoveCatalogNotFound);
  expect(cataloging.withdraw({ item: "shared" })).toEqual({ item: "shared", count: 1 });
  expect(cataloging._evaluated({ catalog: second, item: "shared" })).toEqual([]);
  expect(cataloging.withdraw({ item: "shared" })).toEqual({ item: "shared", count: 0 });
  expect(cataloging.reset()).toEqual({ count: 1 });
  expect(cataloging._evaluated({ catalog: second, item: "kept" })).toEqual([]);
  expect(cataloging.reset()).toEqual({ count: 0 });
  expect(cataloging._catalogs()).toEqual([]);
  expect(() => index(cataloging, second, "late", 1)).toThrow(IndexCatalogNotFound);
  expect(declare(cataloging, "second", "asc", null)).toBe(second);
  expect(registration.refusals).toEqual({
    INDEX_CATALOG_NOT_FOUND: IndexCatalogNotFound,
    INDEX_INVALID_TEXT: IndexInvalidText,
    REMOVE_CATALOG_NOT_FOUND: RemoveCatalogNotFound,
    UNINDEX_NOT_INCLUDED: UnindexNotIncluded,
  });
});
