# Diagnosing

## Purpose

Keep the problems found during a task together, so people can see everything
available in one stable, ordered report.

## Principle

Ada checks two records. She reports an error in one, a warning in the other, and
another error later in the first. Reading the list gives both errors before the
warning, with problems at the same severity ordered by source, position, and
code. One error names a related place to inspect. Reporting that error and its
related place again makes no copies. While either error remains the check is not
clean. Retracting the first record's problems leaves the warning and makes the
check clean; clearing leaves no problems at all.

## Types

```types
opaque Severity
  One of `"error"` or `"warning"`.
```

## State

```state
a set of Diagnostics with
  an optional scope String
  a severity Severity
  a code String
  a message String
  an optional source String
  an optional line Number
  an optional column Number

a set of Relations with
  a diagnostic Diagnostic
  a source String
  an optional line Number
  an optional column Number
  a note String

Rule: diagnostic-keys: At most one Diagnostic exists per scope, Severity, Code, source, line, and column, and at most one Relation exists per Diagnostic, DiagnosticSource, line, column, and note.
Rule: relation-owner: Every Relation refers to a present Diagnostic.
Rule: text-and-positions: Scopes (the check owning replacement), codes, messages, sources, diagnostic identities, and relation notes must be well-formed Unicode strings (`Text`, where empty text and control characters are valid and not interpreted locally); actions refuse malformed Text before changing state and lookup queries answer no row for malformed Text; lines and columns are one-based positive safe integers.
Rule: optional-locations: Scope and source are optional with omission and explicit `undefined` both meaning absence; a line is optional and requires a source; a column is optional and requires a line; a related location always has a source and follows the same optional line and column rules.
Rule: stable-identities: A diagnostic is keyed by its optional scope, severity, code, optional source, optional line, and optional column, and a related location by its diagnostic, source, optional line, optional column, and note; both use deterministic, collision-safe opaque identity encodings stable across concept instances, scope-and-source retraction, and later reporting of the same key.
```

## Actions

```actions
report(scope?: String, severity: Severity, code: String, message: String, source?: String, line?: Number, column?: Number) : returns (diagnostic: Diagnostic)
  where severity is neither error nor warning
  then
    refuses UNKNOWN_SEVERITY "A diagnostic is an error or a warning."
  where a present scope, code, message, or a present source is not Text
  then
    refuses INVALID_TEXT "Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text."
  where a position is not a positive safe integer, has no source, or has a column without a line
  then
    refuses INVALID_LOCATION "A location needs a source; line and column must be positive safe integers, and a column needs a line."
  where a diagnostic already has scope, severity, code, source, line, and column
  then
    retain its first message and relations and return that diagnostic
    returns diagnostic
  where no diagnostic has that key
  then
    add it and return its stable identity
    returns diagnostic

addRelatedLocation(diagnostic: Diagnostic, source: String, line?: Number, column?: Number, note: String) : returns (relation: Relation)
  where diagnostic, source, or note is not Text
  then
    refuses INVALID_TEXT "Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text."
  where diagnostic not in diagnostics
  then
    refuses DIAGNOSTIC_NOT_FOUND "There is no such diagnostic."
  where a position is not a positive safe integer or has a column without a line
  then
    refuses INVALID_LOCATION "A location needs a source; line and column must be positive safe integers, and a column needs a line."
  where that exact relation exists
  then
    produce it without adding a copy
    returns relation
  where that exact relation does not exist
  then
    add it and return its stable identity
    returns relation

retractGroup(scope?: String, source?: String) : returns (scope?: String, source?: String, count: Number)
  where a present scope or source is not Text
  then
    refuses INVALID_TEXT "Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text."
  where scope and source are Text or missing
  then
    remove every diagnostic with that optional scope and source and all of its relations
    returns scope, source, count

clear() : returns (count: Number)
  where true
  then
    remove every diagnostic and relation
    produce how many diagnostics were removed
    returns count
```

## Queries

```queries
_all () : many (diagnostic: Diagnostic, scope?: String, severity: Severity, code: String, message: String, source?: String, line?: Number, column?: Number)
  Orders errors before warnings, then by scope, source, line, column, and code.
  Missing scopes, sources, lines, and columns sort before present values;
  present scopes and sources and all codes use ascending UTF-8 byte order, and
  positions use ascending numeric order. The uniqueness key makes this a total
  order independent of reporting order. `scope`, `source`, `line`, and `column`
  are always own properties; an absent value is `undefined`.

_errors () : many (diagnostic: Diagnostic, scope?: String, code: String, message: String, source?: String, line?: Number, column?: Number)
  Returns the errors in their `_all` order. `scope`, `source`, `line`, and
  `column` are always own properties; an absent value is `undefined`.

_for (source?: String) : many (diagnostic: Diagnostic, scope?: String, severity: Severity, code: String, message: String, line?: Number, column?: Number)
  Treats an omitted or explicit `undefined` source as the absent source and
  returns no rows for a malformed source. Matching diagnostics retain their
  `_all` order. `scope`, `line`, and `column` are always own properties; an
  absent value is `undefined`.

_related (diagnostic: Diagnostic) : many (source: String, line?: Number, column?: Number, note: String)
  Returns no rows for an unknown or malformed Diagnostic. Orders by source in
  ascending UTF-8 byte order, then line, column, and note, with missing
  positions first. The uniqueness key makes this a total order. `line` and
  `column` are always own properties; an absent value is `undefined`.

_rendered () : one (text: String)
  Writes one entry per standing Diagnostic in `_all` order: upper-case
  severity, code, optional source and position, and message. Entries are
  newline-separated, and newlines in messages remain present. Returns one fixed
  sentence when no Diagnostic stands.

_clean () : one (clean: Flag)
  Always returns one row. `clean` is true when no error stands, including when
  warnings stand, and false otherwise.
```
