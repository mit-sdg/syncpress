# Referencing

## Purpose

Find supported references in generated HTML and safely rewrite them after their
replacements are known.

## Principle

Ada scans generated HTML containing links, images, and embedded resources. Each
found address says which element and attribute owns it, where it appears in the
HTML, and which other addresses share that element or attribute. Ada can replace
an address safely or trust supplied markup to replace one whole element. The HTML
is finished only after every found address has an answer. Once finished, its
answers are fixed: an identical repeated answer is idempotent, while a changed
answer is refused. Scanning again forgets the old answers, and removing the scan
makes its old reference identities invalid. Primary image sources also carry
their source-backed authored attributes for application policy to interpret.

## Types

```types
opaque Form
  One of `"address"` or `"markup"`.

opaque Kind
  One of `"link"`, `"image"`, `"embed"`, or `"download"`.

opaque Role
  One of `"hyperlink"`, `"download"`, `"base"`, `"link-resource"`, `"image"`, `"image-candidate"`, `"input-image"`, `"media-source"`, `"source-candidate"`, `"media"`, `"poster"`, `"script"`, `"frame"`, `"embedded-resource"`, or `"track"`.
  Only elements in the HTML namespace and these ASCII case-insensitive element/attribute pairs are supported (the HTML parser chooses the effective value when malformed input repeats an attribute): `a[href]` (`hyperlink` or `download` when `download` is present, kind `link` or `download`, label descendant text), `area[href]` (`hyperlink` or `download` when `download` is present, kind `link` or `download`, label `alt`), `base[href]` (`base`, `link`, empty label), `link[href]` (`link-resource`, `embed`, empty label), `img[src]` (`image`, `image`, label `alt`), `img[srcset]` (`image-candidate`, `image`, label `alt`), `input[type=image][src]` (`input-image`, `image`, label `alt`), `source[src]` (`media-source`, `embed`, empty label), `source[srcset]` (`source-candidate`, `image`, empty label), `audio[src]` and `video[src]` (`media`, `embed`, empty label), `video[poster]` (`poster`, `embed`, empty label), `script[src]` (`script`, `embed`, empty label), `iframe[src]` (`frame`, `embed`, empty label), `embed[src]` (`embedded-resource`, `embed`, empty label), `track[src]` (`track`, `embed`, empty label).
  Form actions, citation attributes, ping lists, `srcdoc`, CSS URLs, SVG references, and all other element/attribute pairs are outside this concept's contract.

opaque Attribute
  One of `"href"`, `"src"`, `"srcset"`, or `"poster"`.

opaque Span
  A source span record `{ start: Number, end: Number }` of nonnegative safe integer offsets.

opaque Attributes
  Decoded source-backed image attributes (`Map<String, String>`) keyed by canonical lowercase name in ascending JavaScript string order.
  Only a primary `img[src]` reference exposes `attributes`, containing every decoded, parser-retained, source-backed attribute value on that element (using the parser's effective value for repeated or malformed attributes and omitting attributes without a parser source location); no `srcset` candidate, `input[type=image]`, `source`, or other reference exposes `attributes`.
```

## State

```state
a set of Sources with
  a subject String
  a part String
  a text String
  a revision Number

a set of Elements with
  a source Source
  a tag String
  a span Span

a set of Slots with
  an element Element
  an attribute Attribute
  a decodedValue String
  a span Span

a set of References with
  a source Source
  an element Element
  a slot Slot
  an index Number
  a raw String
  a kind Kind
  a role Role
  a tag String
  an attribute Attribute
  a label String
  a line Number
  a column Number
  a target Span
  an elementSpan Span
  optional attributes Attributes
  an optional answer String
  an optional form Form

Rule: one-source-per-slot: At most one Source exists per Subject and Part.
Rule: text-and-positions: Subjects, parts, identities, decoded HTML addresses, canonical lowercase tag names, scanned HTML, labels, and answers are well-formed Unicode strings (`Text`, empty text valid); `index` is a nonnegative safe integer (zero for non-`srcset` references, zero-based valid-candidate order for `srcset`); `line` and `column` are one-based positive safe integers in the generated HTML supplied to `scan`, pointing to the first source character spelling the URL (or the insertion position where an empty or valueless attribute's value would begin).
Rule: raw-and-srcset: `raw` is the HTML-decoded attribute value; for `srcset`, the decoded value is parsed with the HTML candidate algorithm (retaining commas inside URL tokens including data URLs, removing trailing separator commas, recognizing descriptor whitespace and parentheses, ignoring candidates with invalid, repeated, zero, or mutually incompatible descriptors), with each valid candidate recorded as a separate Reference.
Rule: revisioned-identities: Every source-backed supported element receives an opaque `Element` identity shared by all references on that element, and every supported attribute containing at least one reference receives an opaque `Slot` identity shared by all candidates in one `srcset`; a `Source` identity is a collision-safe opaque encoding of its exact `(subject, part)` (reused by rescans and drop-then-scan, independent of punctuation or control characters, and distinct from diagnostic source text); each scan allocates a new revision, and `Element`, `Slot`, and `Reference` identities include that revision so identities from an earlier scan or before a drop never name a later record.
```

## Actions

```actions
scan(subject: String, part: String, text: String) : returns (source: Source, count: Number, replaced: Flag, completed: Flag)
  where subject, part, or text is not Text
  then
    refuses INVALID_TEXT "Subjects, parts, identities, HTML, and answers must be well-formed text."
  where all inputs are Text
  then
    replace any source for subject and part, including its references and answers
    parse text with HTML fragment recovery and add every supported reference
    and completed true exactly when count is zero
    returns source, count, replaced, completed

resolve(reference: Reference, form: Form, value: String) : returns (reference: Reference, source: Source, subject: String, part: String, changed: Flag, completed: Flag)
  where reference or value is not Text
  then
    refuses INVALID_TEXT "Subjects, parts, identities, HTML, and answers must be well-formed text."
  where form is neither address nor markup
  then
    refuses INVALID_FORM "Answer form must be address or markup."
  where reference is not in references
  then
    refuses REFERENCE_NOT_FOUND "There is no such reference."
  where the source is finished and form or value differs from the stored answer
  then
    refuses SOURCE_FINISHED "A finished source cannot accept a changed answer."
  where form is address and value cannot be represented as one reference in its HTML attribute
  then
    refuses UNREPRESENTABLE_ADDRESS "This address cannot be represented as one HTML reference."
  where form is markup and another markup answer has an overlapping element span
  then
    refuses OVERLAPPING_MARKUP "A markup answer overlaps another markup answer."
  where the answer is allowed
  then
    replace that reference's answer and form if either differs
    true exactly when this change moved its source from unfinished to finished
    returns reference, source, subject, part, changed, completed

drop(subject: String, part: String) : returns (source: Source, count: Number, dropped: Flag)
  where subject or part is not Text
  then
    refuses INVALID_TEXT "Subjects, parts, identities, HTML, and answers must be well-formed text."
  where inputs are Text
  then
    remove any source for subject and part with all its references
    produce its stable identity, how many references were removed, and whether a source was present
    returns source, count, dropped
```

## Queries

```queries
_source (source: Source) : optional (subject: String, part: String)
  Returns no row while the Source has no current scan. Any query given a non-Text
  argument returns no row or no rows according to its cardinality.

_reference (reference: Reference) : optional (reference: Reference, source: Source, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes)
  Returns no row for an unknown identity or an identity from an earlier scan
  revision. In this query, _references, and _unanswered, attributes is present
  only for a primary img[src] reference. Every returned Attributes map is a fresh
  null-prototype map in UTF-16 code-unit order; changing it cannot change stored
  state.

_references (source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes)
  Returns every current reference in element source order, then attribute source
  order, then candidate order. A Source without a current scan returns no rows.

_unanswered (source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes)
  Filters the _references sequence to unanswered references without reordering
  it. A Source without a current scan returns no rows.

_finished (subject: String, part: String) : optional (source: Source, text: String)
  Returns no row when the slot has no current scan or while any current reference
  is unanswered. When present, text is the rewritten scan text. A scan with no
  references is finished immediately.
```
