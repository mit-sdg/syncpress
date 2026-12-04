# Templating

## Purpose

Validate and evaluate Liquid templates and inline Liquid sources under a strict
static-lookup, HTML-escaping, explicit-trust subset while recording transitive
partial trees for opaque subjects, rather than owning template file paths or
resolving duplicate source origins (owned by `Filing`).

## Principle

Mina defines `page.html` and `includes/header.html`, where `page.html` invokes
`{% render "includes/header.html" %}`. Evaluating `page.html` for a page
HTML-escapes `Ada & Bob` while inserting `page.content` unescaped because her
caller explicitly trusts `["page", "content"]`. Missing optional values work in
`if`/`unless`/`default`, while printing an undefined variable returns status
`failed` with code `UNDEFINED_VARIABLE` and exact template coordinates without
discarding the previous successful partial-tree snapshot. Defining an invalid
template returns status `invalid` with coordinates and leaves prior definitions
untouched.

## Types

```types
external Subject
  Opaque identity of the subject for which an inline source or named template is evaluated.

Code is INVALID_TRUSTED_PATH or INVALID_TRUSTED_VALUE or RECURSIVE_TEMPLATE or TEMPLATE_FAILED or TEMPLATE_NOT_FOUND or TEMPLATE_SYNTAX or UNDEFINED_VARIABLE or UNSUPPORTED_TEMPLATE or USED_TEMPLATE_NOT_FOUND
  Normalized template validation or evaluation failure code.

opaque DefineStatus
  One of `"defined"` or `"invalid"`.

opaque EvaluateStatus
  One of `"rendered"` or `"failed"`.

opaque Keys
  A nonempty ordinary dense list of literal string context path segments (`List<String>`).

opaque Paths
  An ordinary dense list of trusted context path declarations (`List<Keys | { wildcard: Keys }>`), where an exact path trusts one own string value and a `wildcard` path ranges `*` over enumerable own members of plain mappings or items of dense lists (skipping missing or null finals and requiring every selected present value to be a string). Trust survives `assign` and named `render` arguments but never survives filters (`raw`, `default`, `capture`), and authors cannot mint trusted values.

opaque Values
  A host-supplied JSON-like context mapping not mutated during evaluation.

opaque Tree
  An ordinary dense list of template names (`List<String>`) in depth-first first-mention order with each name appearing once.
```

## State

```state
a set of Templates with
  a unique name String
  a source String
  a digest String
  a directUses seq of String

a set of Evaluations with
  a subject Subject
  a part String
  a tree Tree
  unique subject and part

Rule: liquid-subset: Uses installed LiquidJS built-in tags, expressions, and filters with no custom author tags or filters (`raw` filter remains an identity filter that never disables escaping; `{% raw %}` blocks remain supported). `include`, Liquid `layout`, and `cycle` are unsupported; `render` requires one literal nonempty quoted name not starting with `/`, `./`, or `../`, accepts named `key: value` arguments (excluding `__proto__`), and rejects `with` and `for`; every context property access in all branches must use static literal segments (rejecting dynamic bracket expressions such as `collections[which]`).
Rule: strict-variables-and-escaping: `strictVariables` is enabled with `lenientIf` permitting optional checks in `if`, `elsif`, `unless`, and `default` input; all interpolated output is HTML-escaped (`&`, `<`, `>`, `"`, `'`) unless its exact internal value came from an authorized `trusted` path.
Rule: clock-free-date: The built-in `date` filter formats only the instant its input names and never reads the clock. An input of `"now"` or `"today"`, or any other input that would need the current instant, fails evaluation with code UNSUPPORTED_TEMPLATE, so the same source and context always render byte-identical output.
Rule: stable-identities: Template identity is deterministically derived from `name` and survives replacement and forget-then-define; `digest` is the SHA-256 hex digest of `source`.
Rule: path-ownership-external: Templating enforces no source-origin lock on template names; `define` replaces an existing name when valid, leaving file-path uniqueness to `Filing`.
```

## Actions

```actions
define (name: String, source: String) : returns (status: DefineStatus, template?: Template, changed?: Flag, code?: Code, message?: String, line?: Number, column?: Number)
  where name is not nonempty well-formed text or source is not well-formed text
  then
    refuses DEFINE_INVALID_INPUT "Template name must be nonempty well-formed text and source must be well-formed text."
  where name and source are valid text and source fails Liquid syntax parsing
  then
    leave Templates unchanged and set status to invalid with code TEMPLATE_SYNTAX, message, and any available line and column
    returns status, template, changed, code, message, line, column
  where name and source are valid text, source parses as Liquid, and source uses an unsupported Liquid tag, dynamic render, or dynamic property access
  then
    leave Templates unchanged and set status to invalid with code UNSUPPORTED_TEMPLATE, message, and any available line and column
    returns status, template, changed, code, message, line, column
  where source is valid supported Liquid and a Template has name with the exact same source
  then
    retain that Template unchanged with status defined and changed false
    returns status, template, changed, code, message, line, column
  where source is valid supported Liquid and no Template for name has the exact same source
  then
    add or replace the Template for name with its SHA-256 digest and direct render uses, preserving Template identity, with status defined and changed true
    returns status, template, changed, code, message, line, column

forget (name: String) : returns (template: Template)
  where name is not well-formed text or no Template has name
  then
    refuses FORGET_TEMPLATE_NOT_FOUND "There is no such template."
  where a Template has name
  then
    remove that Template without altering previously recorded Evaluations snapshots
    returns template

evaluateSource (subject: Subject, part: String, source: String, context: Values, trusted: Paths, sourceName?: String, sourceLine?: Number) : returns (status: EvaluateStatus, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)
  where part is not nonempty well-formed text, source is not well-formed text, a present sourceName is not well-formed text, or a present sourceLine is not a positive safe integer
  then
    refuses EVALUATE_SOURCE_INVALID_INPUT "Evaluation part, source, and optional source location metadata must be well-formed."
  where inputs are well-formed and source fails syntax or subset validation, trusted paths/values are invalid, a referenced partial is missing or recursive, an undefined variable is printed, a `date` filter input needs the current instant, or Liquid evaluation fails
  then
    leave any prior Evaluation for (subject, part) unchanged and set status to failed with normalized code (UNSUPPORTED_TEMPLATE for a clock-dependent `date` input), message, and any available source (applying sourceName and sourceLine offset for inline body errors), line, and column
    returns status, output, code, message, source, line, column
  where inputs are well-formed and inline Liquid evaluation succeeds
  then
    record the transitive partial Tree used by this evaluation in Evaluations for (subject, part) and set status to rendered with output
    returns status, output, code, message, source, line, column

evaluateTemplate (template: Template, subject: Subject, part: String, context: Values, trusted: Paths) : returns (status: EvaluateStatus, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)
  where part is not nonempty well-formed text
  then
    refuses EVALUATE_TEMPLATE_INVALID_PART "Evaluation part must be nonempty well-formed text."
  where part is valid and template is not in Templates
  then
    leave any prior Evaluation for (subject, part) unchanged and set status to failed with code TEMPLATE_NOT_FOUND and message
    returns status, output, code, message, source, line, column
  where part is valid, template is in Templates, and trusted paths/values are invalid, a referenced partial is missing or recursive, an undefined variable is printed, a `date` filter input needs the current instant, or Liquid evaluation fails
  then
    leave any prior Evaluation for (subject, part) unchanged and set status to failed with normalized code (UNSUPPORTED_TEMPLATE for a clock-dependent `date` input), message, and any available template source, line, and column
    returns status, output, code, message, source, line, column
  where part is valid, template is in Templates, and template evaluation succeeds
  then
    record the template name and its transitive partial Tree in Evaluations for (subject, part) and set status to rendered with output
    returns status, output, code, message, source, line, column
```

## Queries

```queries
_template (name: String) : optional (template: Template, digest: String)
  answers the current Template identity and SHA-256 digest for exact name
  answers no row when name is not well-formed text or has no current Template

_tree (template: Template) : many (used: String)
  answers the transitive literal render partial names reachable from template's current source
  answers no rows when template is unknown or uses no partials
  orders rows in depth-first first-mention order with each name once

_subjectTree (subject: Subject, part: String) : many (used: String)
  answers the recorded template and partial names from the latest successful evaluation of (subject, part)
  answers no rows when part is not well-formed text or no successful Evaluation exists for (subject, part)
  orders rows in depth-first first-mention order with each name once
```
