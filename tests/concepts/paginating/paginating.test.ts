import { expect, test } from "bun:test";
import { PaginateInvalidItems, PaginateSeriesNotFound, PaginatingConcept, WithdrawSeriesNotFound } from "@concepts/paginating/paginating.ts";
import { paginating } from "@concepts/paginating/registry.ts";

const declaration = { name: "archive", perPage: 2, routePattern: "/archive/:page/" };

test("constructs without arguments and registers the declared refusals", () => {
  expect(PaginatingConcept.length).toBe(0);
  expect(new PaginatingConcept()._allSeries()).toStrictEqual([]);
  expect(paginating.refusals).toEqual({
    PAGINATE_SERIES_NOT_FOUND: PaginateSeriesNotFound,
    PAGINATE_INVALID_ITEMS: PaginateInvalidItems,
    WITHDRAW_SERIES_NOT_FOUND: WithdrawSeriesNotFound,
  });
});

test("slices items, links exact rows, and copies input and output lists", () => {
  const p = new PaginatingConcept();
  const series = p.declare(declaration).series!;
  expect(p._series({ name: "archive" })).toStrictEqual([
    { series, perPage: 2, routePattern: "/archive/:page/", paginated: false },
  ]);
  expect(p._pages({ series })).toStrictEqual([]);
  const items = ["e", "d", "c", "b", "a"];
  expect(p.paginate({ series, items })).toStrictEqual({ series, count: 3 });
  const pages = p._pages({ series });
  expect(pages).toStrictEqual([
    { page: expect.any(String), number: 1, total: 3, address: "/archive/1/", next: "/archive/2/", items: ["e", "d"] },
    { page: expect.any(String), number: 2, total: 3, address: "/archive/2/", previous: "/archive/1/", next: "/archive/3/", items: ["c", "b"] },
    { page: expect.any(String), number: 3, total: 3, address: "/archive/3/", previous: "/archive/2/", items: ["a"] },
  ]);
  const { page, ...slice } = pages[0]!;
  expect(p._page({ page })).toStrictEqual([{ series, name: "archive", ...slice }]);
  items[0] = "changed";
  pages[0]!.items.pop();
  p._page({ page })[0]!.items.pop();
  expect(p._page({ page })[0]!.items).toStrictEqual(["e", "d"]);
  expect(p.declare(declaration)).toStrictEqual({ status: "declared", series, changed: false });
  expect(p._pages({ series })).toHaveLength(3);
  expect(p.paginate({ series, items: [] })).toStrictEqual({ series, count: 1 });
  expect(p._pages({ series })).toStrictEqual([{ page, number: 1, total: 1, address: "/archive/1/", items: [] }]);
  expect(p._page({ page: pages[1]!.page })).toStrictEqual([]);
  expect(p.withdraw({ name: "archive" })).toStrictEqual({ series, count: 1 });
  expect(p._page({ page })).toStrictEqual([]);
  expect(p.declare(declaration).series).toBe(series);
  p.paginate({ series, items: [] });
  expect(p._pages({ series })[0]!.page).toBe(page);
});

test("accepts page patterns with percent-encoded controls in canonical addresses", () => {
  const p = new PaginatingConcept();
  const result = p.declare({ name: "encoded", perPage: 1, routePattern: "/%01/:page/" });
  expect(result.status).toBe("declared");
  p.paginate({ series: result.series!, items: ["a", "b"] });
  expect(p._pages({ series: result.series! }).map(({ address }) => address)).toEqual(["/%01/1/", "/%01/2/"]);
});

test("validates declarations and dense items without changing prior pages", () => {
  const p = new PaginatingConcept();
  const series = p.declare(declaration).series!;
  p.paginate({ series, items: ["x"] });
  const before = p._pages({ series });
  for (const [update, code] of [
    [{ name: "" }, "INVALID_SERIES_NAME"],
    [{ name: "\ud800" }, "INVALID_SERIES_NAME"],
    [{ perPage: 0 }, "INVALID_PER_PAGE"],
    [{ perPage: 1.25 }, "INVALID_PER_PAGE"],
    [{ perPage: Number.MAX_SAFE_INTEGER + 1 }, "INVALID_PER_PAGE"],
    [{ routePattern: "/x/" }, "INVALID_ROUTE_PATTERN"],
    [{ routePattern: "/:page/:page" }, "INVALID_ROUTE_PATTERN"],
    [{ routePattern: "/:page/index.html" }, "INVALID_ROUTE_PATTERN"],
    [{ routePattern: "/%E2%8:page%AA/" }, "INVALID_ROUTE_PATTERN"],
  ] as const) {
    expect(p.declare({ ...declaration, ...update })).toStrictEqual({ status: "invalid", code, detail: expect.any(String) });
  }
  expect(() => p.paginate({ series: "missing", items: [] })).toThrow(PaginateSeriesNotFound);
  for (const items of [Array<string>(1), [undefined], [1], ["\ud800"], new (class extends Array<string> {})()]) {
    expect(() => p.paginate({ series, items: items as string[] })).toThrow(PaginateInvalidItems);
  }
  expect(() => p.withdraw({ name: "missing" })).toThrow(WithdrawSeriesNotFound);
  expect(p._pages({ series })).toStrictEqual(before);
  expect(p.declare({ ...declaration, perPage: 3 })).toStrictEqual({ status: "declared", series, changed: true });
  expect(p._pages({ series })).toStrictEqual([]);
  for (const name of ["é", "z", "🗻", "\uE000"]) p.declare({ ...declaration, name });
  expect(p._allSeries().map(({ name }) => name)).toStrictEqual(["archive", "z", "é", "\uE000", "🗻"]);
  expect(p._allSeries()[0]).toStrictEqual({ series, ...declaration, perPage: 3, paginated: false });
});
