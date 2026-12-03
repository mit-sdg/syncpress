# Concept Specification Format

Each Markdown file in `design/concepts/` is the readable contract for one
concept. It uses small fenced notations for types, state, actions, queries, and
the few rules that do not fit an operation.

Sync-engine 1.2 checks type declarations, state structure, and operation
signatures. Keep the notation regular, but prefer a short, clear statement
over a more elaborate schema when explaining what a concept guarantees.

## Sections

Use these sections in order:

1. `Purpose`
2. `Principle`
3. `Types`
4. `State`
5. `Actions`
6. `Queries`
7. `Contracts`, only when necessary

Do not add subject-specific second-level sections. Put value definitions in
`Types`, retained data in `State`, behavior in `Actions`, and query explanations
in `Queries`.

Every concept declares state, including a concept whose state is small. The
`State` section contains one Simple State Form (SSF) fence and no other prose.

## Types

The type namespace is closed. The built-in SSF primitives are `Number`,
`String`, `Flag`, `Date`, and `DateTime`. State declarations can introduce
concept-owned identities; do not redeclare them in `types`. Declare other
named types in a `types` fence:

```types
external Author
  An identity bound by the application to the author type it uses.

Status is PENDING or COMPLETE

opaque Location
  A record with a source name and, when known, a one-based source line.
```

Use `external` for a type bound by the application, `opaque` for a locally
specified value whose structure is described in prose, and `Name is A or B`
for an enumeration. A declaration begins at the left margin. Indented text is
a short semantic definition, not implementation commentary. Opaque types can
describe records, collections, or alternatives; state their observable rules
for shape, order, duplicates, or ownership when those rules matter.

Do not declare primitive refinements. Use `String` or `Number` on the field
and state requirements such as well-formed Unicode, non-empty text, or a
positive safe integer in the owning action branches. Names such as `Path` or
`Bytes` have no shared meaning; declare them locally when needed.

When a value grammar or fixed correspondence needs several paragraphs or a
table, put that explanation after the `types` fence in the same section. Keep
the declaration sufficient to identify the type being explained. Use distinct
names when concepts use a broad word differently. Give a reused record shape
an opaque name; keep a short, one-use result row inline.

These forms are distinct:

```text
value?: T         the field may be absent
T | null          the field is present and may be null
T | undefined     the field is present and may be undefined
```

On action input, an omitted field and a field whose value is `undefined` both
mean absence unless the action says otherwise.

An `optional` query returns zero or one row. It does not make the fields of a
returned row optional.

## State

State uses the SSF grammar described in [Concept State: Simple State
Form](https://github.com/61040-fa25/conceptbox/blob/main/design/background/detailed/concept-state.md).
For example:

```state
a set of Notes with
  an author Author
  a text String
  a status Status
  an optional location Location

a Settings with
  an enabled Flag
```

Use `a set of Types` for a collection and `a Type` or `an Type` for an
exactly-one singleton. Indent fields and give them explicit names beginning
with a lowercase letter: in `a text String`, `text` is the field name and
`String` is its type. Use `optional` for an optional scalar relation, `set of`
for an unordered multi-valued relation, and `seq of` for an ordered relation.
Enumeration values are uppercase.

SSF describes sets and relations, not storage containers or navigation costs.
Uniqueness beyond SSF multiplicity, identity stability, and other invariants go
in `Contracts` only when action behavior does not already make them clear.

## Actions

Actions retain the sync-engine notation:

```actions
write (author: Author, text: String) : returns (note: Note)
  where text is not well-formed Unicode
  then
    refuses INVALID_TEXT "A note must be well-formed text."
  where text is well-formed Unicode
  then
    add a Note for author with text and status PENDING
    returns note
```

Write conditions, state changes, and returns in execution order. Branch order is
the validation order when more than one condition applies. State whether a
refusal changes state when it is not failure-atomic. Refusal codes and messages
are externally observable.

Give each alternative its own `where` condition and `then` block, with
`returns` or `refuses` as the last line of the block.

Keep lifecycle transitions in action bodies. A short explanation may precede
the fence when several branches share a grammar or external mechanism that would
otherwise be repeated.

## Queries

Each query has a signature followed by a short informal description:

```queries
_note (note: Note) : optional (author: Author, text: String)
  Returns no row for an unknown Note.

_notes (author: Author) : many (note: Note, text: String)
  Returns the author's Notes in creation order.
```

Describe lookup behavior, ordering, absence, copies, and relationships that the
signature cannot express. Do not repeat fields already visible in the
signature. Put a shared rule on the query where it matters first and refer to it
briefly from another query only when omission would be ambiguous.

Query bodies are contractual prose, not executable predicates. Implementation
and principle tests establish that the prose remains true.

`one` returns one row, `optional` returns zero or one row, and `many` returns
zero or more rows. Queries do not change state.

## Contracts

Use `Contracts` only for a testable rule that cannot be stated naturally by the
types, SSF state, actions, or query descriptions. Typical examples are a global
uniqueness invariant, identity stability across deletion, or an environmental
assumption shared by several operations.

```contracts
contract one-name-per-item
  No two Items have the same name.

contract stable-item-identity on remove, write
  Removing and recreating the same named Item preserves its identity.
```

The optional `on` list names the operations to which a contract applies. Keep
contracts short. Do not use them for responsibility boundaries, summaries, or
restatements of operation behavior.
