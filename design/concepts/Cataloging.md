# Cataloging

## Purpose

Admit projected items into named catalogs under declared conditions and keep
every catalog in a deterministic order for publication and inspection.

## Principle

Ada declares a newest-first catalog sorted by a card's `data.date` field and a
featured catalog that accepts cards whose `data.featured` field equals true.
Indexing complete cards places qualifying entries in deterministic order;
entries with no date follow dated entries. Re-indexing a changed card updates
its projection and position, and re-indexing a card that no longer qualifies
removes its earlier featured entry. Ada can unindex one membership, withdraw an
item from every catalog, or reset all catalog state.

## Types

```types
opaque Direction
  One of `"asc"` or `"desc"`.

opaque Value
  One of `null`, a boolean (`Flag`), a finite number (`Number`), well-formed Unicode text (`String`), a dense list of `Value` items, or a `Values` record.
  Records are plain or null-prototype objects with enumerable data properties.
  Symbol keys, accessors, cycles, sparse or decorated lists, array subclasses or arrays with another prototype, other class instances, proxies, functions, bigint, `undefined` inside a `Value`, `NaN`, and positive or negative infinity are not `Value`s.
  Negative zero is normalized to zero.
  Inputs are normalized and cloned before storage, and queries return clones.

opaque Values
  A plain or null-prototype record whose own well-formed Unicode string keys map to `Value`.
  Map order is not significant.

opaque Condition
  One of three exact-shape field predicates: `{ test: "equals", field: String, value: Value }`, `{ test: "contains", field: String, value: Value }`, or `{ test: "exists", field: String }`.
  Condition records contain exactly those fields.
  Equality is recursive structural `Value` equality.
  `contains` means structural membership for a list and exact case-sensitive substring containment for two texts; it is false for other value kinds.
```

## State

```state
a set of Catalogs with
  a name String
  a selector String
  a direction Direction
  an optional sort String
  an optional condition Condition

a set of Entries with
  a catalog Catalog
  an item String
  a path String
  a tiebreak String
  a card Values
  an optional sortKey Value

Rule: stable-identities: A Catalog identity is determined by its Name, and an Entry identity by its Catalog and Item. Both survive redeclaration and remove-then-add.
Rule: well-formed-text: Catalog names, selectors, catalog and item identities, paths, and tiebreaks must be well-formed Unicode strings (`Text`); actions refuse `INVALID_TEXT` before using another non-Text value, and lookup queries answer no row for a non-Text input.
Rule: portable-glob-selector: A selector follows the shared portable glob value contract: it is nonempty, case-sensitive, matches a complete `/`-separated path, includes dotfiles, and supports portable wildcards, classes, braces, extglobs, quoting, and escapes; malformed or unbalanced syntax is not a selector.
Rule: field-path: A sort or condition field has one or more dot-separated segments containing only ASCII letters, digits, `_`, or `-`, with no escapes, empty segments, whitespace, or leading or trailing dots; traversal follows own record properties only, never indexes a list, treats missing traversal as a missing sort key or non-matching condition, and treats explicit `null` as present.
```

## Actions

```actions
declare(name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null) : returns (catalog: Catalog, changed: Flag)
  where name is not Text
  then
    refuses INVALID_TEXT "Names, selectors, identities, paths, and tiebreaks must be text."
  where selector is not a valid portable glob
  then
    refuses INVALID_SELECTOR "A catalog selector must be a valid portable glob."
  where direction is neither asc nor desc
  then
    refuses INVALID_DIRECTION "Direction must be asc or desc."
  where a present sort is not a Field
  then
    refuses INVALID_FIELD "A configured field must use dotted ASCII segments."
  where condition is not null or a supported Condition
  then
    refuses INVALID_CONDITION "A condition must be null or one supported field predicate."
  where a catalog has the same complete policy
  then
    produce that catalog and changed false
    returns catalog, changed
  where a catalog has the name and another policy
  then
    replace its policy and re-evaluate retained entries without resurrecting
      cards that were previously excluded
    produce catalog and changed true
    returns catalog, changed
  where no catalog has name
  then
    add it and return catalog and changed true
    returns catalog, changed

index(catalog: Catalog, item: String, path: String, tiebreak: String, card: Values) : returns (entry: Entry, included: Flag, changed: Flag)
  where catalog, item, path, or tiebreak is not Text
  then
    refuses INVALID_TEXT "Names, selectors, identities, paths, and tiebreaks must be text."
  where catalog is absent
  then
    refuses CATALOG_NOT_FOUND "There is no such catalog."
  where card is not a record of Values
  then
    refuses INVALID_CARD "A card must be a record of supported values."
  where path does not match the selector or card does not satisfy the catalog condition
  then
    remove its prior entry if present and return included false with whether state changed
    returns entry, included, changed
  where card satisfies the condition and an equal normalized projection is indexed
  then
    produce that entry with included true and changed false
    returns entry, included, changed
  where card satisfies the condition and no entry matches exactly
  then
    derive its sort key, add or replace the entry, and return included true and changed true
    returns entry, included, changed

unindex(catalog: Catalog, item: String) : returns (entry: Entry)
  where catalog or item is not Text
  then
    refuses INVALID_TEXT "Names, selectors, identities, paths, and tiebreaks must be text."
  where item is absent from catalog
  then
    refuses NOT_INCLUDED "This item is not indexed in that catalog."
  where item is present
  then
    remove and return its entry
    returns entry

removeCatalog(name: String) : returns (catalog: Catalog, count: Number)
  where name is not Text
  then
    refuses INVALID_TEXT "Names, selectors, identities, paths, and tiebreaks must be text."
  where no catalog has name
  then
    refuses CATALOG_NOT_FOUND "There is no such catalog."
  where a catalog has name
  then
    remove it and all of its entries and return how many entries were removed
    returns catalog, count

withdraw(item: String) : returns (item: String, count: Number)
  where item is not Text
  then
    refuses INVALID_TEXT "Names, selectors, identities, paths, and tiebreaks must be text."
  where true
  then
    remove the item from every catalog and return how many entries were removed
    returns item, count

reset() : returns (count: Number)
  where true
  then
    remove every catalog and entry and return how many catalogs were removed
    returns count
```

## Queries

```queries
_catalogs () : many (catalog: Catalog, name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null)
  Lists catalogs by name in ascending UTF-8 byte order.

_named (name: String) : optional (catalog: Catalog, selector: String, direction: Direction, sort: String | null, condition: Condition | null)
  Returns no row when name is not Text or no catalog has that name.

_entries (catalog: Catalog) : many (entry: Entry, item: String, card: Values)
  Lists entries in the catalog's deterministic order. Present sort keys compare
  ascending by kind: null, boolean, number, text, list, then record. False
  precedes true; numbers use numeric order; text uses UTF-8 byte order. Lists
  compare element by element and then by length. Records compare normalized keys
  and corresponding values member by member and then by member count. Descending
  reverses only the present-key comparison; missing keys remain after every
  present key. Remaining ties use tiebreak text and then item identity, both
  ascending in UTF-8 byte order. The resulting total order is independent of
  indexing order. An absent or non-Text catalog produces no rows.

_membership (item: String) : many (entry: Entry, catalog: Catalog, name: String)
  Lists memberships by catalog name in ascending UTF-8 byte order. An absent or
  non-Text item produces no rows.

_position (catalog: Catalog, item: String) : optional (index: Number)
  Returns the zero-based position in `_entries` order, or no row when the catalog
  or membership is absent or either input is not Text.

_record () : one (catalogs: Values)
  Projects every declared catalog name as an own property, including names such
  as `__proto__`. Each property contains the complete cards in `_entries` order.
```
