# DocumentParsing

## Purpose

Separate a document's YAML details from the body they describe, so both can be
kept in one ordinary text and read independently.

## Principle

Ada writes a note with a `---` header containing a title, followed by prose.
Parsing it returns the title as an attribute and the exact prose as the body,
and remembers which line starts that body. A note without a header is all body
and has no attributes. Parsing a valid revision for the same subject replaces
the old values but keeps the document identity. A malformed or unclosed revision
is refused and leaves the previous valid document unchanged. Forgetting removes
the document.

## Types

```types
opaque Values
  A normalized YAML 1.2 Core mapping (`Map<String, AttributeValue>`) with unique literal string keys and no implied key order, materialized as an ordinary safe object where names such as `__proto__` remain ordinary own data properties.
  Each attribute value is `null`, a boolean, a JavaScript string, a finite binary64 number (integer syntax read without rounding and accepted only within JavaScript's safe integer range, rejecting `NaN`, infinities, and out-of-range integers), a sequence of normalized values, or a nested normalized mapping.
  Front matter is one YAML 1.2 document using the YAML 1.2 Core schema; parser warnings are malformed; empty or comment-only front matter is the empty mapping, and every non-empty root must be a mapping (scalar, sequence, and explicit null roots are malformed).
  Only implicit Core tags and the explicit Core tags `!!map`, `!!seq`, `!!str`, `!!null`, `!!bool`, `!!int`, and `!!float` are accepted; custom tags and YAML 1.1 tags such as `!!binary`, `!!set`, and `!!timestamp` are malformed; merge keys are not enabled so `<<` is an ordinary string key.
  Every mapping key must be a literal string scalar and unique as a string (numeric, boolean, null, alias, and collection keys are malformed).
  Anchors and aliases are accepted and expanded into independent normalized values; cyclic, unresolved, or excessive expansion (more than 100 materialized alias expansions in one parse) is malformed.
```

## State

```state
a set of Documents with
  a subject String
  an attributes Values
  a body String
  a bodyLine Number

Rule: stable-document-identity on parse, forget: Document identity is document: followed by the JSON string encoding of the complete Subject; it is stable across replacement, forgetting, reparsing, and separate concept instances, and distinct Subjects have distinct identities.
Rule: subject-and-text: A subject is any JavaScript string, whereas input document text and stored and returned document bodies are well-formed Unicode strings (`Text`).
Rule: front-matter-fences: A text has front matter only when its first physical line is exactly `---` (no leading or trailing whitespace, comment, or byte-order mark), closed by the first later physical line that is also exactly `---`, with each fence line ending independently in LF or CRLF (a lone CR is text; `...`, indented `---`, or `---` with whitespace/comment are not fences); an opening fence at end of input or without an exact closing fence is malformed.
Rule: body-and-bodyLine: The YAML source is the exact text between the two fences, and the body is the exact suffix after the closing fence's line ending with no newline normalization (empty when the closing fence is at end of input or followed only by its line ending; blank lines after the closing fence belong to the body); `bodyLine` is one-based—1 without front matter, or the line immediately after the closing fence with front matter even when the body is empty.
```

## Actions

```actions
parseDocument(subject: String, text: String) : returns (document: Document, attributes: Values, body: String)
  where text has an unclosed front-matter header or its attributes are outside the normalized YAML subset
  then
    refuses MALFORMED_ATTRIBUTES "The attributes at the top of this document cannot be parsed."
  where text has no front-matter header or has a well-formed one
  then
    atomically replace the document values for subject while keeping its stable identity
    returns document, attributes, body

removeDocument(subject: String) : returns (document: Document)
  where subject has no document
  then
    refuses DOCUMENT_NOT_FOUND "There is no document for this subject."
  where subject has a document
  then
    remove it
    returns document
```

## Queries

```queries
_document (subject: String) : optional (document: Document, attributes: Values, body: String, bodyLine: Number)
  Returns no row when subject has no document. Attributes returned here and by
  `parse` are deep copies; mutating an observation cannot change stored state or
  a later observation.

_all () : many (document: Document, subject: String)
  Returns one row per subject in ascending JavaScript string order, which
  compares UTF-16 code units.
```
