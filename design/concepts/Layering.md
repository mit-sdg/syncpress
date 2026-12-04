# Layering

## Purpose

Resolve ranked configuration or metadata mappings for opaque subjects with
recursive mapping merges, atomic replacement of scalar/sequence values, and
per-leaf origin provenance, rather than matching file glob patterns or parsing
YAML documents.

## Principle

Ada sets two default layers at ranks 0 and 1 plus a front-matter layer at rank
9007199254740991 for one page in a single atomic `setLayers` call. Nested
mappings merge recursively while later scalars and lists replace earlier ones.
Every resolved leaf reports which ranked layer supplied it. She can also
contribute an individual rank, withdraw one rank to reveal earlier values and
origins again, or clear all layers for the subject. Duplicate ranks on one
subject are refused.

## Types

```types
external Subject
  Opaque identity of the record whose ranked layers are merged.

opaque Value
  A JSON/YAML-like value: `null`, boolean (`Flag`), well-formed Unicode string (`String`), finite binary64 number (`Number`, `-0` normalized to `0`), dense list of `Value`, or `Values` plain mapping. Sparse/decorated arrays, accessors, symbols, non-plain instances, `undefined`, `NaN`, infinities, and cycles are invalid.

opaque Values
  A plain or null-prototype mapping whose own enumerable literal string keys map to `Value`, safely preserving names such as `__proto__`.

opaque Keys
  An ordinary dense list of literal string key segments (`List<String>`) traversing mappings only; empty list names the resolved root mapping.

opaque LayerSpec
  An input record `{ rank: Number, values: Values }` pairing a finite binary64 rank (`-0` normalized to `0`) with a valid `Values` mapping.

opaque LayerSpecs
  An ordinary dense list of `LayerSpec` records (`List<LayerSpec>`) containing distinct normalized ranks.
```

## State

```state
a set of Records with
  a unique subject Subject

a set of Layers with
  a record Record
  a rank Number
  a values Values
  unique record and rank

Rule: stable-identities: Record identity is deterministically derived from `subject`, and Layer identity from `(subject, normalized rank)`, surviving withdrawal, clear, and replacement.
Rule: rank-merge-semantics: Effective mappings resolve in ascending numeric rank regardless of arrival order: mapping over mapping merges recursively (preserving container origin while updating added/replaced descendants), while any other incoming value replaces the existing value and its subtree.
Rule: deep-copies: Contributions are normalized and copied on write, and every query returns deep copies.
```

## Actions

```actions
contribute (subject: Subject, rank: Number, values: Values) : returns (layer: Layer)
  where rank is not a finite number
  then
    refuses CONTRIBUTE_INVALID_RANK "A layer rank must be a finite number."
  where rank is finite and values is not a valid Values mapping
  then
    refuses CONTRIBUTE_INVALID_VALUES "A layer contribution must be a finite JSON-like mapping."
  where rank is finite, values is valid, and a Layer already exists for subject at normalized rank
  then
    refuses CONTRIBUTE_RANK_TAKEN "This subject already has a layer at this rank."
  where rank is finite, values is valid, and normalized rank is free for subject
  then
    create subject's Record if absent and add the normalized Layer at rank
    returns layer

setLayers (subject: Subject, layers: LayerSpecs) : returns (subject: Subject, count: Number)
  where layers is not a valid LayerSpecs list with finite distinct ranks and valid Values mappings
  then
    refuses SET_INVALID_LAYERS "Layers must be a dense list of distinct finite ranks with valid mappings."
  where layers is a valid LayerSpecs list
  then
    create subject's Record if absent, atomically replace all existing Layers for subject with the normalized layers, and count stored layers as count
    returns subject, count

withdraw (subject: Subject, rank: Number) : returns (layer: Layer)
  where rank is not a finite number
  then
    refuses WITHDRAW_INVALID_RANK "A layer rank must be a finite number."
  where rank is finite and no Layer exists for subject at normalized rank
  then
    refuses WITHDRAW_NO_SUCH_LAYER "This subject has no layer at this rank."
  where rank is finite and a Layer exists for subject at normalized rank
  then
    remove that Layer
    returns layer

clear (subject: Subject) : returns (subject: Subject, count: Number)
  where true
  then
    remove subject's Record and every Layer belonging to subject as count
    returns subject, count
```

## Queries

```queries
_present (subject: Subject) : optional (count: Number)
  answers the number of Layers currently stored on subject's Record (0 when setLayers stored an empty list)
  answers no row when subject has no Record (before any contribute or setLayers, or after clear)

_resolved (subject: Subject) : one (values: Values)
  answers a deep copy of subject's effective merged mapping in ascending rank order (empty mapping when subject has no layers)

_value (subject: Subject, path: Keys) : optional (value: Value)
  answers a deep copy of the resolved value at path (explicit null is present)
  answers no row when path is invalid, missing, or traverses a non-mapping

_flag (subject: Subject, path: Keys, otherwise: Flag) : one (value: Flag)
  answers the resolved boolean at path, or otherwise when path is invalid, absent, or non-boolean

_equal (subject: Subject, path: Keys, value: Value) : one (present: Flag, equal: Flag)
  answers whether path is present and structurally equal to value (false, false when path is invalid or absent; values outside Value domain compare unequal)

_origin (subject: Subject, path: Keys) : optional (rank: Number, layer: Layer)
  answers the contributing rank and Layer for a resolved non-root path
  answers no row for an invalid, absent, or root path

_leafOrigins (subject: Subject) : many (path: Keys, rank: Number, layer: Layer)
  answers each scalar or empty-mapping leaf path with its contributing rank and Layer (sequences are not traversed)
  answers no rows when subject has no resolved leaves
  orders rows in deterministic ascending UTF-8 key-traversal order

_layers (subject: Subject) : many (layer: Layer, rank: Number, values: Values)
  answers every contributed Layer for subject with deep-copied values
  answers no rows when subject has no layers
  orders rows by rank in ascending numeric order
```
