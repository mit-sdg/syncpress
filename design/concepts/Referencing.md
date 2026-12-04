# Referencing

## Purpose

Find supported URL references in generated HTML for named parts of opaque
subjects and safely rewrite them by address or whole-element markup once every
reference has an answer, rather than resolving filesystem paths, choosing site
routes, or building `<picture>` elements.

## Principle

Ada scans a page's converted HTML body containing a link and a primary image.
Each discovered reference reports its element, attribute, role, source span, and
(for primary `img[src]`) source-backed authored attributes. Ada answers the link
with a canonical address and replaces the image element with `<picture>` markup.
Only once every reference in that scan is answered does `_finished` expose the
rewritten HTML, after which conflicting changes are refused while identical
repeats stay idempotent. Reference queries continue to expose both the original
scanned `raw` value and the recorded `answer` and `form`. Rescanning allocates a
new revision that invalidates earlier reference identities; dropping removes the
scan.

## Types

```types
external Subject
  Opaque identity of the page or generated document whose HTML part is scanned.

opaque Form
  One of `"address"` or `"markup"`.

opaque Kind
  One of `"link"`, `"image"`, `"embed"`, or `"download"`.

opaque Role
  One of `"hyperlink"`, `"download"`, `"base"`, `"link-resource"`, `"image"`, `"image-candidate"`, `"input-image"`, `"media-source"`, `"source-candidate"`, `"media"`, `"poster"`, `"script"`, `"frame"`, `"embedded-resource"`, or `"track"`, covering HTML-namespace `a[href]`, `area[href]`, `base[href]`, `link[href]`, `img[src]`, `img[srcset]`, `input[type=image][src]`, `source[src]`, `source[srcset]`, `audio[src]`, `video[src]`, `video[poster]`, `script[src]`, `iframe[src]`, `embed[src]`, and `track[src]`.

opaque Attribute
  One of `"href"`, `"src"`, `"srcset"`, or `"poster"`.

opaque Span
  A source span `{ start: Number, end: Number }` of nonnegative safe integer offsets.

opaque Attributes
  Decoded source-backed image attributes (`Map<String, String>`) exposed only on primary `img[src]` references in ascending key order as a fresh null-prototype copy.

opaque ResolveStatus
  One of `"resolved"` or `"invalid"`.
```

## State

```state
a set of Sources with
  a subject Subject
  a part String
  a text String
  a revision Number
  unique subject and part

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
  an optional attributes Attributes
  an optional answer String
  an optional form Form

Rule: revisioned-identities: Source identity is deterministically derived from `(subject, part)` and reused across rescans and drop-then-scan; every `scan` allocates a new `revision`, and `Element`, `Slot`, and `Reference` identities include that revision so handles from earlier scans never match a later scan.
Rule: srcset-and-positions: `raw` is the pre-rewrite HTML-decoded scanned value; `srcset` uses the HTML candidate parsing algorithm (recording each valid candidate as its own Reference with zero-based `index`); `line` and `column` are one-based offsets in the scanned HTML.
Rule: completion-and-immutability: A Source with zero references finishes immediately on `scan`; otherwise it finishes when every current Reference has an answer, after which identical answers are idempotent and different answers are refused.
```

## Actions

```actions
scan (subject: Subject, part: String, text: String) : returns (source: Source, count: Number, replaced: Flag, completed: Flag)
  where part or text is not well-formed text
  then
    refuses SCAN_INVALID_TEXT "Scan part and HTML text must be well-formed text."
  where part and text are well-formed text
  then
    replace any Source for (subject, part) with a new revision, parse text with HTML fragment recovery, record all supported References as count, set replaced to whether a prior Source existed, and set completed to whether count is zero
    returns source, count, replaced, completed

resolve (reference: Reference, form: Form, value: String) : returns (status: ResolveStatus, reference: Reference, source?: Source, subject?: Subject, part?: String, changed?: Flag, completed?: Flag, code?: String, detail?: String)
  where value is not well-formed text
  then
    refuses RESOLVE_INVALID_VALUE "A reference answer must be well-formed text."
  where value is well-formed text and form is neither address nor markup
  then
    refuses RESOLVE_INVALID_FORM "Answer form must be address or markup."
  where value is text, form is valid, and reference is not in References
  then
    refuses RESOLVE_REFERENCE_NOT_FOUND "There is no such current reference."
  where value is text, form is valid, reference is in References, reference's Source is finished, and either form or value differs from reference's stored answer
  then
    refuses RESOLVE_SOURCE_FINISHED "A finished HTML source cannot accept a changed answer."
  where value is text, reference is in References, reference's Source is unfinished, form is address, and value cannot be represented safely as one reference in its HTML attribute
  then
    leave References unchanged and set status to invalid with code UNREPRESENTABLE_ADDRESS and detail
    returns status, reference, source, subject, part, changed, completed, code, detail
  where value is text, reference is in References, reference's Source is unfinished, form is markup, and another markup answer in the same Source overlaps reference's elementSpan
  then
    leave References unchanged and set status to invalid with code OVERLAPPING_MARKUP and detail
    returns status, reference, source, subject, part, changed, completed, code, detail
  where value is text, form is valid, reference is in References, and (form, value) equals reference's existing form and answer
  then
    retain reference unchanged with status resolved, changed false, and completed false
    returns status, reference, source, subject, part, changed, completed, code, detail
  where value is text, form is valid, reference is in References, reference's Source is unfinished, (form, value) is representable and non-overlapping, and differs from reference's existing answer
  then
    store form and answer on reference and set status resolved, changed true, and completed true iff this answer completed reference's Source
    returns status, reference, source, subject, part, changed, completed, code, detail

drop (subject: Subject, part: String) : returns (source: Source, count: Number, dropped: Flag)
  where part is not well-formed text
  then
    refuses DROP_INVALID_PART "Scan part must be well-formed text."
  where part is well-formed text
  then
    remove any Source for (subject, part) along with its Elements, Slots, and References as count and report dropped
    returns source, count, dropped
```

## Queries

```queries
_source (source: Source) : optional (subject: Subject, part: String)
  answers the Subject and part of a current scanned Source
  answers no row when source is unknown or dropped

_reference (reference: Reference) : optional (reference: Reference, source: Source, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes, form?: Form, answer?: String)
  answers facts for a current Reference, including its pre-rewrite scanned raw value, optional resolved form and answer once answered, and fresh copied attributes only on primary img[src]
  answers no row when reference is unknown or from an earlier scan revision

_references (source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes, form?: Form, answer?: String)
  answers every current Reference in source with its pre-rewrite scanned raw value and any recorded answer and form
  answers no rows when source has no current scan or no references
  orders rows by element source order, then attribute source order, then srcset candidate order

_unanswered (source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes)
  answers all unanswered References in source
  answers no rows when source is unknown or finished
  orders rows in _references order

_finished (subject: Subject, part: String) : optional (source: Source, text: String)
  answers the current Source and rewritten HTML text when (subject, part) has a finished scan
  answers no row when part is not text, no scan exists, or any reference remains unanswered

_allUnanswered (part: String) : many (subject: Subject, source: Source, reference: Reference)
  answers every unanswered Reference across all scanned Sources in the named part
  answers no rows when part is not text or every scan in that part is finished
  orders rows by canonical Subject identity, then _references order
```
