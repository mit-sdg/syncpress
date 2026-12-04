# Paginating

## Purpose

Slice an ordered sequence of opaque items into deterministic one-based linked
pages (`>= 1` page even for an empty sequence) under a declared page size and
`:page` route pattern, rather than filtering or sorting collections, claiming
global routes, or rendering templates.

## Principle

Ada declares an `archive` series with `perPage: 2` and route `/archive/:page/`.
Paginating five ordered items creates three `Page` records at `/archive/1/`,
`/archive/2/`, and `/archive/3/` with slice sizes 2, 2, and 1, no `previous` on
page 1, and no `next` on page 3. Paginating an empty list still creates one
page at `/archive/1/` with an empty slice and `total: 1`. Re-paginating
atomically replaces the series's pages; withdrawing removes the series and all
its pages.

## Types

```types
external Item
  Opaque identity of an ordered item sliced across pages.

opaque Items
  An ordinary dense list of `Item` identities (`List<Item>`).

opaque SeriesStatus
  One of `"declared"` or `"invalid"`.
```

## State

```state
a set of Series with
  a unique name String
  a perPage Number
  a routePattern String
  a paginated Flag

a set of Pages with
  a series Series
  a number Number
  a total Number
  an address String
  an optional previous String
  an optional next String
  an items seq of Item
  unique series and number

Rule: valid-series: `name` is nonempty well-formed Unicode text; `perPage` is a positive safe integer; `routePattern` contains exactly one `:page` marker whose substitution with any positive integer yields a canonical site-absolute route.
Rule: total-and-links: `paginate` creates `max(1, ceil(len(items) / perPage))` pages numbered `1..total`, sets `paginated` true, sets `previous` to page `number - 1`'s address when `number > 1` (absent on page 1), and sets `next` to page `number + 1`'s address when `number < total` (absent on page `total`).
Rule: stable-identities: Series identity is deterministically derived from `name`, and Page identity from `(series, number)`, surviving re-pagination and withdraw-then-declare.
```

## Actions

```actions
declare (name: String, perPage: Number, routePattern: String) : returns (status: SeriesStatus, series?: Series, changed?: Flag, code?: String, detail?: String)
  where name is not nonempty well-formed text
  then
    leave Series unchanged and set status to invalid with code INVALID_SERIES_NAME and detail
    returns status, series, changed, code, detail
  where name is valid and perPage is not a positive safe integer
  then
    leave Series unchanged and set status to invalid with code INVALID_PER_PAGE and detail
    returns status, series, changed, code, detail
  where name and perPage are valid and routePattern does not contain exactly one :page marker expanding to canonical site-absolute routes
  then
    leave Series unchanged and set status to invalid with code INVALID_ROUTE_PATTERN and detail
    returns status, series, changed, code, detail
  where name, perPage, and routePattern are valid and a Series has name with the same perPage and routePattern
  then
    retain the Series and its Pages unchanged with status declared and changed false
    returns status, series, changed, code, detail
  where name, perPage, and routePattern are valid and no Series for name matches both perPage and routePattern
  then
    add or replace the Series with paginated false, remove any prior Pages of that Series, and set status declared and changed true
    returns status, series, changed, code, detail

paginate (series: Series, items: Items) : returns (series: Series, count: Number)
  where series is not in Series
  then
    refuses PAGINATE_SERIES_NOT_FOUND "There is no such pagination series."
  where series is in Series and items is not an ordinary dense list of Item identities
  then
    refuses PAGINATE_INVALID_ITEMS "Pagination items must be a dense list of item identities."
  where series is in Series and items is a valid Items list
  then
    atomically replace all Pages of series with max(1, ceil(len(items) / perPage)) numbered Pages, mark series paginated true, and count the created Pages as count
    returns series, count

withdraw (name: String) : returns (series: Series, count: Number)
  where name is not well-formed text or no Series has name
  then
    refuses WITHDRAW_SERIES_NOT_FOUND "There is no such pagination series."
  where a Series has name
  then
    remove the Series and all of its Pages, counting removed Pages as count
    returns series, count
```

## Queries

```queries
_series (name: String) : optional (series: Series, perPage: Number, routePattern: String, paginated: Flag)
  answers the declared Series for exact name
  answers no row when name is not well-formed text or has no Series

_allSeries () : many (series: Series, name: String, perPage: Number, routePattern: String, paginated: Flag)
  answers every declared Series
  answers no rows when no Series exists
  orders rows by name in ascending UTF-8 byte order

_pages (series: Series) : many (page: Page, number: Number, total: Number, address: String, previous?: String, next?: String, items: Items)
  answers every Page of series with a fresh copy of its sliced items list
  answers no rows when series is unknown or not yet paginated
  orders rows by number in ascending numeric order

_page (page: Page) : optional (series: Series, name: String, number: Number, total: Number, address: String, previous?: String, next?: String, items: Items)
  answers the series, name, numbering, route links, and copied item slice for an exact Page identity
  answers no row when page is unknown or removed
```
