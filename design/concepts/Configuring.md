# Configuring

## Purpose

Parse a YAML 1.2 configuration document into normalized values with per-path
source coordinates and evaluate it against a caller-supplied declarative schema
into a positive acceptance outcome or accumulated source-located problems,
rather than hardcoding one application's policy rules inside the parser or
discarding YAML coordinates before validation.

## Principle

Ada loads a project configuration against a schema that allows `site`, `paths`,
and `deploy` sections, requires a canonical directory route for `site.basePath`,
and defaults `paths.output` to `dist`. A valid document becomes accepted,
providing normalized values, exact `(line, column)` coordinates, and stable
`Node` identities for every entry. Reloading a revision with an unknown
top-level key and a malformed `site.basePath` produces status `invalid`, removes
accepted status, and retains both source-located problems together. Repeating an
identical valid source and schema reports no change; removing the subject drops
its document, nodes, and problems.

## Types

```types
external Subject
  Opaque identity of the configuration source being parsed and validated.

opaque Value
  A normalized YAML 1.2 Core value: `null`, a boolean (`Flag`), a finite binary64 number (`Number`, with integer syntax accepted only within the safe integer range and `-0` normalized to `0`), well-formed Unicode text (`String`), a dense list of `Value`, or a `Values` mapping.

opaque Values
  A plain or null-prototype mapping whose own enumerable well-formed Unicode string keys map to `Value`, with no implied key order and safe own properties for names such as `__proto__`.

opaque Keys
  An ordinary dense list of well-formed Unicode string path segments (`List<String>`); the empty list names the root mapping.

opaque Schema
  A caller-supplied declarative structural schema specifying allowed mapping keys, field types (boolean, string, finite number, positive safe integer, mapping, list, portable relative path, canonical directory address, canonical HTTP(S) origin, portable glob), defaults, optional/required constraints, and cross-field dependencies, with no application-specific rules embedded in Configuring. A mapping field may also be marked `disableable`, which additionally accepts the literal `false` as disabled (see rule `disableable-false`). A mapping field may also be marked `open`, which accepts keys the schema does not declare, each with any normalized value (see rule `open-mapping`).

opaque LoadStatus
  One of `"accepted"` or `"invalid"`.

opaque Problem
  A source-located configuration problem record `{ code: String, message: String, line: Number, column: Number }` where `line` and `column` are one-based positive safe integers.

State is ACCEPTED or INVALID
  Authoritative schema-evaluation outcome of a loaded configuration document.
```

## State

```state
a set of Documents with
  a unique subject Subject
  a source String
  a schema Schema
  a State
  an optional values Values
  a problems seq of Problem

a set of Accepted Documents where state is ACCEPTED

a set of Nodes with
  a document Document
  a path Keys
  a line Number
  a column Number
  unique document and path

Rule: yaml-12-core: Configuration input is parsed as one YAML 1.2 Core mapping with unique literal string keys; parser warnings, non-mapping roots, custom or YAML 1.1 tags, merge keys, non-string keys, unsafe integers, non-finite numbers, and cyclic or excessive (>100) alias expansion produce source-located problems.
Rule: stable-identities: Document identity is deterministically derived from `subject`, and Node identity from `(document, path)`; reloading or remove-then-load preserves both identities.
Rule: atomic-outcome: Loading replaces a subject's Document, Nodes, and Problems atomically; an invalid load leaves the Document out of `Accepted Documents` while retaining any parsed YAML Nodes and all accumulated Problems.
Rule: schema-neutrality: Configuring evaluates only the caller-supplied `Schema` and hardcodes no product-specific key names or domain semantics.
Rule: disableable-false: A mapping field marked `disableable` accepts the literal `false` as disabled. An accepted load normalizes a disabled field to omission: the key is absent from accepted values and from every query over them, exactly as if the key had been omitted, while its YAML node and coordinates stay indexed for diagnostics. Every other non-mapping value at that location, including `true`, `null`, numbers, text, and lists, violates the schema and is reported as `INVALID_FIELD` at that location.
Rule: open-mapping: An `open` mapping accepts undeclared keys with any normalized value. Configuring gives those values no meaning; they are kept in accepted values like declared ones, and every declared key in the mapping is still validated by its own rule.
Rule: deep-copies: Inputs are normalized and copied on load, and every query returns independent copies that cannot mutate stored state.
```

## Actions

```actions
load (subject: Subject, source: String, schema: Schema) : returns (status: LoadStatus, document: Document, changed: Flag, problemCount: Number)
  where source is not well-formed text
  then
    refuses LOAD_INVALID_SOURCE "Configuration source must be well-formed text."
  where source is well-formed text and schema is not a valid declarative Schema
  then
    refuses LOAD_INVALID_SCHEMA "Configuration schema must be a valid declarative schema."
  where source and schema are valid and a Document for subject is in Accepted Documents with the exact same source and normalized schema
  then
    retain the accepted Document unchanged with status accepted, changed false, and problemCount 0
    returns status, document, changed, problemCount
  where source and schema are valid and source fails YAML 1.2 Core parsing, has a non-mapping root, or violates one or more rules in schema
  then
    atomically replace subject's Document with state INVALID, clear values, retain parsed Nodes and all accumulated Problems, and set status to invalid with changed true
    returns status, document, changed, problemCount
  where source and schema are valid, source parses as a YAML 1.2 Core mapping satisfying every rule in schema, and no Accepted Document for subject already matches that exact source and normalized schema
  then
    atomically replace subject's Document with state ACCEPTED, store normalized values with schema defaults applied and every disabled `disableable` mapping omitted, index Nodes, clear Problems, and set status to accepted with changed true and problemCount 0
    returns status, document, changed, problemCount

remove (subject: Subject) : returns (document: Document)
  where no Document exists for subject
  then
    refuses REMOVE_DOCUMENT_NOT_FOUND "There is no configuration document for this subject."
  where a Document exists for subject
  then
    remove the Document along with its Nodes and Problems
    returns document
```

## Queries

```queries
_accepted (subject: Subject) : optional (document: Document, values: Values)
  answers the accepted Document and a deep copy of its normalized values when subject's Document is in Accepted Documents
  answers no row when subject has no Document or its Document is in state INVALID

_value (subject: Subject, path: Keys) : optional (value: Value)
  answers a deep copy of the normalized value at path for subject's accepted Document
  answers no row when subject has no accepted Document, path is not a valid Keys list, or path is absent

_entries (subject: Subject, path: Keys) : many (key: String, value: Value, node: Node)
  answers each own mapping entry at path for subject's accepted Document along with its stable Node identity
  answers no rows when subject has no accepted Document, path is invalid, or the value at path is not a mapping
  orders rows by key in ascending UTF-8 byte order

_items (subject: Subject, path: Keys) : many (index: Number, value: Value, node: Node)
  answers each element of a sequence at path for subject's accepted Document along with its zero-based index and stable Node identity
  answers no rows when subject has no accepted Document, path is invalid, or the value at path is not a sequence
  orders rows by index in ascending numeric order

_node (subject: Subject, path: Keys) : optional (node: Node, line: Number, column: Number)
  answers the stable Node identity and one-based source coordinates for path (including defaulted paths on an accepted Document, whose coordinates fall back to the nearest indexed ancestor or 1:1)
  answers no row when subject has no Document, path is invalid, or path is neither indexed in YAML nor defaulted in an accepted Document

_location (subject: Subject, path: Keys) : optional (line: Number, column: Number)
  answers the one-based YAML line and column of path or its nearest indexed ancestor for subject's Document
  answers no row when subject has no Document, path is invalid, or YAML parsing failed before producing a root node

_problems (subject: Subject) : many (code: String, message: String, line: Number, column: Number)
  answers all accumulated YAML and schema problems for subject's invalid Document
  answers no rows when subject has no Document or its Document is accepted
  orders rows in parser and schema discovery order
```
