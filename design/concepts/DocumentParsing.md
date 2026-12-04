# DocumentParsing

## Purpose

Separate optional YAML 1.2 front matter from a text document's body while
recording the one-based body starting line, rather than merging layered defaults
or validating whole-project configuration schemas.

## Principle

Ada parses a Markdown note that begins with `---`, declares `title: Notes`,
closes with `---`, and continues with prose. Parsing produces status `parsed`,
the normalized attributes `{ title: "Notes" }`, the exact prose body, and
`bodyLine: 4`. A note without fences parses as all body with empty attributes
and `bodyLine: 1`. Reparsing a malformed or unclosed header returns status
`malformed` with a diagnostic location and leaves the previous valid document
untouched. Removing the subject forgets its document.

## Types

```types
external Subject
  Opaque identity of the source document being parsed.

opaque Values
  A normalized YAML 1.2 Core mapping with unique literal well-formed Unicode string keys and no implied key order, materialized with safe own data properties for names such as `__proto__`. Values are `null`, booleans, well-formed Unicode strings, finite binary64 numbers (safe integers only for integer syntax, `-0` normalized to `0`), dense sequences of normalized values, or nested mappings. Empty or comment-only front matter yields the empty mapping; non-empty non-mapping roots, parser warnings, custom or YAML 1.1 tags, merge keys, non-string keys, duplicate keys, and cyclic or excessive (>100) alias expansion are malformed.

opaque ParseStatus
  One of `"parsed"` or `"malformed"`.
```

## State

```state
a set of Documents with
  a unique subject Subject
  an attributes Values
  a body String
  a bodyLine Number

Rule: stable-identity: Document identity is deterministically determined by `subject` and survives replacement and remove-then-parse.
Rule: front-matter-fences: Text has front matter only when its first physical line is exact `---` (no leading/trailing whitespace, comment, or BOM), closed by the first later physical line of exact `---`, each ending independently in LF or CRLF; an unclosed opening fence is malformed.
Rule: body-and-line: Body is the exact suffix after the closing fence's line ending with no newline normalization (empty if nothing follows); `bodyLine` is one-based—1 without front matter, or the line immediately after the closing fence.
Rule: deep-copies: Stored attributes are normalized copies, and queries return independent deep copies.
```

## Actions

```actions
parseDocument (subject: Subject, text: String) : returns (status: ParseStatus, document?: Document, attributes?: Values, body?: String, bodyLine?: Number, code?: String, detail?: String, line?: Number, column?: Number)
  where text is not well-formed Unicode text
  then
    refuses PARSE_INVALID_TEXT "Document text must be well-formed Unicode text."
  where text has an unclosed front-matter fence or attributes outside the normalized YAML 1.2 Core mapping subset
  then
    leave any prior Document for subject unchanged and set status to malformed with code MALFORMED_ATTRIBUTES, detail, and any available line and column
    returns status, document, attributes, body, bodyLine, code, detail, line, column
  where text has no front-matter fence or a valid normalized front-matter header
  then
    atomically replace the Document for subject preserving its identity and set status to parsed with copied attributes, exact body, and bodyLine
    returns status, document, attributes, body, bodyLine, code, detail, line, column

removeDocument (subject: Subject) : returns (document: Document)
  where no Document exists for subject
  then
    refuses REMOVE_DOCUMENT_NOT_FOUND "There is no parsed document for this subject."
  where a Document exists for subject
  then
    remove the Document for subject
    returns document
```

## Queries

```queries
_document (subject: Subject) : optional (document: Document, attributes: Values, body: String, bodyLine: Number)
  answers the Document, deep-copied attributes, exact body, and bodyLine for subject
  answers no row when subject has no parsed Document

_all () : many (document: Document, subject: Subject)
  answers every parsed Document with its Subject
  answers no rows when no Document exists
  orders rows by canonical Subject identity
```
