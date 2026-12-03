# Layering

## Purpose

Resolve layered configuration by explicit rank, so broad defaults can be
refined, replaced, withdrawn, and traced to the declaration that supplied each
effective value.

## Principle

Ada contributes tool defaults and a higher-ranked deployment override. The
override changes the output name, adds one nested endpoint detail, and replaces
a format list, while untouched settings remain. The effective configuration is
the same whichever layer arrived first. Each value says which layer supplied it.
Withdrawing the override reveals the defaults again. Two layers cannot use the
same rank.

## Types

```types
opaque Value
  A JSON/YAML-like value: `null`, a boolean (`Flag`), a JavaScript string (`String`), a finite binary64 number (`Number`), a dense sequence of `Value` items (`List<Value>`), or a `Values` plain mapping.
  A plain mapping has either the ordinary object prototype or no prototype with enumerable string-keyed own data properties containing `Value`s; sparse or decorated arrays, non-enumerable properties, accessors, symbol properties, class instances, functions, bigint, `undefined`, and cyclic values are invalid.
  A shared but acyclic input object is copied independently wherever it occurs, negative zero is normalized to zero, contributions are normalized and copied before storage, and every query returns a deep copy preserving ordinary-versus-null mapping prototypes (the resolved root is a synthesized ordinary mapping; each non-root mapping keeps the prototype of the contribution that established that container).
  Two `Value`s are equal when their normalized structures are equal: scalars compare by value (with `-0` normalized to `0`), sequences by length, order, and recursively equal items, and mappings by the same set of literal own keys and recursively equal values regardless of key order or ordinary-versus-null prototype.

opaque Values
  A plain mapping (`Map<String, Value>`) with literal JavaScript-string keys; empty strings, dots, and names such as `__proto__`, `constructor`, and `prototype` have no special behavior and are materialized as safe own data properties.

opaque Keys
  A dense sequence of literal JavaScript-string key segments (`List<String>`) traversing mappings only (sequences are values and their indexes are not path segments).
  An empty path names the complete resolved mapping, a dot inside a segment is an ordinary dot, empty and special-name segments are valid, and a sparse, decorated, non-array, accessor-backed, or non-string path is invalid.
```

## State

```state
a set of Records with
  a subject String

a set of Layers with
  a record Record
  a rank Number
  a values Values

Rule: stable-layer-identity on contribute, withdraw: A Subject and normalized rank identify the same Layer across concept instances, withdrawal, and later contribution. Distinct pairs identify distinct Layers.
Rule: subject-and-rank: A subject is any JavaScript string; a rank is any finite binary64 number (`NaN` and either infinity are invalid, negative zero normalizes to zero); layers resolve in ascending numeric rank regardless of arrival order so the highest applicable rank wins, and at most one layer exists per subject and normalized rank.
```

## Actions

```actions
contribute(subject: String, rank: Number, values: Values) : returns (layer: Layer)
  where rank is not finite
  then
    refuses INVALID_RANK "A layer rank must be a finite number."
  where values are not a JSON/YAML-like mapping
  then
    refuses INVALID_VALUES "A layer contribution must be a finite JSON-like record."
  where rank is already contributed for subject
  then
    refuses RANK_TAKEN "This record already has a contribution at this rank."
  where rank and values are valid and rank is available
  then
    add a copied and normalized ranked contribution
    returns layer

withdraw(subject: String, rank: Number) : returns (layer: Layer)
  where rank is not finite
  then
    refuses INVALID_RANK "A layer rank must be a finite number."
  where rank is finite and absent
  then
    refuses NO_SUCH_LAYER "This record has no contribution at this rank."
  where rank is present
  then
    remove and return its Layer
    returns layer

clear(subject: String) : returns (subject: String, count: Number)
  where true
  then
    remove every contribution for subject
    produce how many were removed
    returns subject, count
```

## Queries

```queries
_resolved (subject: String) : one (values: Values)
  Starts with an empty mapping and applies layers in ascending rank. Existing and
  incoming mappings at the same key merge recursively; every other incoming
  value, including a mapping over a non-mapping, replaces the existing value and
  its entire subtree. Sequences, strings, numbers, booleans, and null therefore
  replace rather than merge. Undefined is not a Value, so there is no deletion
  marker. A subject with no layers resolves to an empty mapping.

_value (subject: String, path: Keys) : optional (value: Value)
  Returns no row for an invalid path, a missing key, or traversal through a
  non-mapping. Explicit null is present.

_flag (subject: String, path: Keys, otherwise: Flag) : one (value: Flag)
  Returns a stored boolean. An invalid, absent, or non-boolean value produces
  `otherwise`.

_equal (subject: String, path: Keys, value: Value) : one (present: Flag, equal: Flag)
  For an invalid or absent path, both flags are false. At a present path,
  comparison uses structural Value equality; a comparison value outside the
  Value domain is unequal rather than a refusal.

_origin (subject: String, path: Keys) : optional (rank: Number, layer: Layer)
  Every resolved non-root path has one origin. A new value or replacement makes
  the contributing layer the origin of the path and every path in its new
  subtree, removing origins from the replaced subtree. A recursive mapping merge
  preserves the existing container's origin while assigning each added or
  replaced descendant to its contributing layer, so a composite mapping can
  retain an older container origin and descendant origins from several newer
  layers. An absent path and the synthesized empty root have no origin.
  Withdrawal recomputes origins from the remaining layers, restoring earlier
  values and origins.

_leafOrigins (subject: String) : many (path: Keys, rank: Number, layer: Layer)
  Lists scalar and empty-mapping leaves in resolved-tree traversal order.
  Sequences are omitted because paths do not traverse them.

_layers (subject: String) : many (layer: Layer, rank: Number, values: Values)
  Lists layers in ascending numeric rank order.
```
