# Cataloging

## Purpose

Admit projected item cards into named catalogs under declared portable-glob
selectors and field conditions, record evaluation completeness per catalog and
item, and maintain every catalog in a deterministic total order, rather than
deciding page publication visibility, projecting application card shapes, or
slicing catalogs into paginated routes.

## Principle

Ada declares a `posts` catalog matching `posts/**/*.md` sorted newest-first by
`data.date` and a `featured` catalog accepting cards where `data.featured`
equals `true`. Indexing complete cards places qualifying items in deterministic
order (missing sort keys last, ties broken by tiebreak text and item identity)
and marks each `(catalog, item)` evaluated whether included or excluded.
Re-indexing a changed card updates its projection and position or removes it
when it no longer qualifies. Redeclaring a catalog clears prior evaluations and
re-filters retained entries; withdrawing removes an item from every catalog.

## Types

```types
external Item
  Opaque identity of the source item indexed in catalogs.

opaque Direction
  One of `"asc"` or `"desc"`.

opaque Value
  One of `null`, a boolean (`Flag`), a finite number (`Number`, `-0` normalized to `0`), well-formed Unicode text (`String`), a dense list of `Value`, or a `Values` plain mapping.

opaque Values
  A plain or null-prototype mapping whose own enumerable well-formed Unicode string keys map to `Value`, safely handling names such as `__proto__`.

opaque Condition
  One of `{ test: "equals", field: String, value: Value }`, `{ test: "contains", field: String, value: Value }`, or `{ test: "exists", field: String }`. `equals` uses structural Value equality; `contains` tests list membership or case-sensitive substring containment.

opaque DeclareStatus
  One of `"declared"` or `"invalid"`.

opaque IndexStatus
  One of `"indexed"`, `"excluded"`, or `"invalid"`.
```

## State

```state
a set of Catalogs with
  a unique name String
  a selector String
  a direction Direction
  an optional sort String
  an optional condition Condition

a set of Entries with
  a catalog Catalog
  an item Item
  a path String
  a tiebreak String
  a card Values
  an optional sortKey Value
  unique catalog and item

a set of Evaluations with
  a catalog Catalog
  an item Item
  an included Flag
  unique catalog and item

Rule: stable-identities: Catalog identity is deterministically derived from `name`, and Entry identity from `(catalog, item)`, surviving redeclaration and remove-then-add.
Rule: portable-glob-and-field: `selector` follows the portable glob contract (nonempty, case-sensitive, matches full `/`-separated path including dotfiles); `sort` and `Condition.field` use dot-separated ASCII `[A-Za-z0-9_-]` segments traversing own mappings only (explicit `null` is present; missing traversal yields an absent sort key or non-matching condition).
Rule: evaluation-tracking: Every valid `index` call records an `Evaluation` for `(catalog, item)` with `included` true or false; redeclaring a catalog with a changed policy clears its `Evaluations` while re-evaluating retained entries without resurrecting previously excluded items; `unindex`, `withdraw`, `removeCatalog`, and `reset` remove corresponding `Evaluations`.
Rule: total-order: Present sort keys order ascending by kind (`null`, boolean `false < true`, numeric, UTF-8 text, element-wise list, sorted-key mapping); `"desc"` reverses present keys only while missing sort keys always follow present keys; remaining ties break by `tiebreak` ascending UTF-8 byte order, then canonical `Item` identity.
Rule: deep-copies: Card inputs are normalized and copied on write, and every query returns deep copies.
```

## Actions

```actions
declare (name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null) : returns (status: DeclareStatus, catalog?: Catalog, changed?: Flag, code?: String, detail?: String)
  where name is not nonempty well-formed text
  then
    leave Catalogs unchanged and set status to invalid with code INVALID_CATALOG_NAME and detail
    returns status, catalog, changed, code, detail
  where name is valid and selector is not a valid portable glob
  then
    leave Catalogs unchanged and set status to invalid with code INVALID_SELECTOR and detail
    returns status, catalog, changed, code, detail
  where name and selector are valid and direction is neither asc nor desc
  then
    leave Catalogs unchanged and set status to invalid with code INVALID_DIRECTION and detail
    returns status, catalog, changed, code, detail
  where name, selector, and direction are valid and sort is not null and not a valid dotted ASCII field path
  then
    leave Catalogs unchanged and set status to invalid with code INVALID_FIELD and detail
    returns status, catalog, changed, code, detail
  where name, selector, direction, and sort are valid and condition is not null and not a valid Condition
  then
    leave Catalogs unchanged and set status to invalid with code INVALID_CONDITION and detail
    returns status, catalog, changed, code, detail
  where all inputs are valid and a Catalog has name with the same complete policy
  then
    retain that Catalog unchanged with status declared and changed false
    returns status, catalog, changed, code, detail
  where all inputs are valid and no Catalog for name matches the complete policy
  then
    add or replace the Catalog, re-evaluate any retained Entries without resurrecting excluded items, clear Evaluations for a replaced Catalog, and set status declared and changed true
    returns status, catalog, changed, code, detail

index (catalog: Catalog, item: Item, path: String, tiebreak: String, card: Values) : returns (status: IndexStatus, entry?: Entry, changed?: Flag, code?: String, detail?: String)
  where catalog is not in Catalogs
  then
    refuses INDEX_CATALOG_NOT_FOUND "There is no such catalog."
  where catalog is in Catalogs and (path or tiebreak is not well-formed text)
  then
    refuses INDEX_INVALID_TEXT "Indexing path and tiebreak must be well-formed text."
  where catalog is in Catalogs, path and tiebreak are text, and card is not a valid Values mapping
  then
    leave Entries and Evaluations unchanged and set status to invalid with code INVALID_CARD and detail
    returns status, entry, changed, code, detail
  where all inputs are valid and (path does not match catalog's selector or card does not satisfy catalog's condition)
  then
    remove any prior Entry for (catalog, item), upsert Evaluation with included false, and set status excluded with whether Entries changed
    returns status, entry, changed, code, detail
  where all inputs are valid, path and card qualify, and an equal normalized Entry already exists for (catalog, item)
  then
    upsert Evaluation with included true and set status indexed with changed false
    returns status, entry, changed, code, detail
  where all inputs are valid, path and card qualify, and no equal normalized Entry exists for (catalog, item)
  then
    derive sortKey, upsert Entry for (catalog, item), upsert Evaluation with included true, and set status indexed with changed true
    returns status, entry, changed, code, detail

unindex (catalog: Catalog, item: Item) : returns (entry: Entry)
  where no Entry exists for (catalog, item)
  then
    refuses UNINDEX_NOT_INCLUDED "This item is not indexed in that catalog."
  where an Entry exists for (catalog, item)
  then
    remove the Entry and any Evaluation for (catalog, item)
    returns entry

removeCatalog (name: String) : returns (catalog: Catalog, count: Number)
  where name is not well-formed text or no Catalog has name
  then
    refuses REMOVE_CATALOG_NOT_FOUND "There is no such catalog."
  where a Catalog has name
  then
    remove the Catalog, all of its Entries as count, and all of its Evaluations
    returns catalog, count

withdraw (item: Item) : returns (item: Item, count: Number)
  where true
  then
    remove every Entry for item as count and every Evaluation for item
    returns item, count

reset () : returns (count: Number)
  where true
  then
    remove every Catalog as count along with all Entries and Evaluations
    returns count
```

## Queries

```queries
_catalogs () : many (catalog: Catalog, name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null)
  answers every declared Catalog
  answers no rows when no Catalog exists
  orders rows by name in ascending UTF-8 byte order

_named (name: String) : optional (catalog: Catalog, selector: String, direction: Direction, sort: String | null, condition: Condition | null)
  answers the Catalog policy for exact name
  answers no row when name is not well-formed text or has no Catalog

_entries (catalog: Catalog) : many (entry: Entry, item: Item, card: Values)
  answers all Entries in catalog with deep-copied cards
  answers no rows when catalog is unknown or empty
  orders rows by catalog's deterministic total order

_membership (item: Item) : many (entry: Entry, catalog: Catalog, name: String)
  answers every Catalog membership of item
  answers no rows when item has no Entries
  orders rows by name in ascending UTF-8 byte order

_position (catalog: Catalog, item: Item) : optional (index: Number)
  answers the zero-based position of item in _entries order for catalog
  answers no row when catalog is unknown or item is not indexed in it

_evaluated (catalog: Catalog, item: Item) : optional (included: Flag)
  answers whether item was included when last evaluated against catalog
  answers no row when catalog is unknown or item has not been evaluated against catalog's current policy

_record () : one (catalogs: Values)
  answers a plain mapping with each declared Catalog name as a safe own property (including `__proto__`) containing deep-copied cards in _entries order
```
