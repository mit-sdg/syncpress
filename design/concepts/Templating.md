# Templating

## Purpose

Fill a reusable Liquid pattern with supplied values, so one layout and its named
fragments can produce HTML for many subjects.

## Principle

Mina makes event pages. She saves a frame and a masthead, and the frame renders
the masthead by its fixed name. Text such as `Ada & Bob` becomes safe HTML, while
the already-produced page body is inserted as HTML only because Mina's
application explicitly trusts the path `["page", "content"]`. A missing optional
subtitle is harmless in a condition, but printing an undefined value is an
error. Asking about the frame reports both the fragments and context paths it
can reach. Reusing the same source changes nothing; replacing it keeps the same
template identity. A missing fragment, recursive tree, unsupported dependency,
or Liquid error reports its location and leaves the last successful output
untouched. That failed renderSource or renderTemplate is also available by its subject with its
normalized refusal code, operator-readable message, and any available location. A later
successful renderSource or renderTemplate for that subject clears the failure. Aggregate
workflows can attempt either render and receive the same failure as data, allowing all affected
sources to be diagnosed before the workflow answers.

## Types

```types
Code is INVALID_TRUSTED_PATH or INVALID_TRUSTED_VALUE or RECURSIVE_TEMPLATE or TEMPLATE_FAILED or TEMPLATE_NOT_FOUND or TEMPLATE_SYNTAX or UNDEFINED_VARIABLE or UNSUPPORTED_TEMPLATE or USED_TEMPLATE_NOT_FOUND
  A normalized template failure code.
  A Failure message begins with the normative sentence for its code; for an undefined variable whose name is available, it appends ` Missing: `, the JSON-quoted variable name, and `.`, and other safe details already identified by the corresponding template error are appended after its sentence.

opaque AttemptStatus
  One of `"rendered"` or `"failed"`.
  An attempt returns status `"rendered"` with only its Filling or Rendering and output populated (failure fields absent), or status `"failed"` with code, message, and any available source, line, and column populated (successful-result fields absent); an exception outside the declared template failure classes remains a fault and an older Failure for the subject must not turn it into a failed attempt.

opaque Keys
  A nonempty ordinary dense array of literal JavaScript-string context path segments (`List<String>`) with the standard array prototype and no extra properties.
  Empty segments, dots, names such as `__proto__`, and `*` have no special meaning in an exact path; read paths use strings for literal numeric indexes too.

opaque Paths
  A list of trusted path declarations (`List<Keys | { wildcard: Keys }>`).
  An ordinary string array is always exact (`["collections", "*", "*", "excerpt"]` trusts only literal `*` members). A wildcard declaration is an ordinary plain or null-prototype record with exactly its enumerable data `wildcard` member (a nonempty dense string path containing at least one `*`), where each `*` ranges over enumerable own data members of a plain record or items of a dense standard array, other segments read exact own properties, missing or null final values are skipped, and every selected present value must be a string (excluding inherited values, accessors, proxies, sparse arrays, and decorated containers).
  All Liquid output is HTML-escaped (`&`, `<`, `>`, `"`, `'`) while authored literal template text is not; only an exact path or selected structural wildcard value in `trusted` is exempt, and every selected value must resolve to an own string value in the context.
  Trust belongs to the exact internal value (surviving `assign` aliases and named `render` arguments, never surviving filters such as `raw` or `default` or `capture`), and template authors cannot create a trusted value.

opaque Values
  A host-supplied JSON-like context record supplied by the application and not mutated during evaluation.

opaque Owner
  One of `Template`, `Filling`, or `Rendering`.

opaque Tree
  A list of template names (`List<String>`) representing a dependency snapshot.
```

## State

```state
a set of Templates with
  a name String
  a source String
  a digest String
  a directUses set of String
  a directReads set of Keys
  an optional origin String

a set of Fillings with
  a subject String
  a digest String
  an output String
  a directUses set of String
  a dependency Tree
  an effectiveReads set of Keys

a set of Renderings with
  a template Template
  a subject String
  an output String
  a dependency Tree
  an effectiveReads set of Keys

a set of Failures with
  a subject String
  a code Code
  a message String
  an optional templateName String
  an optional line Number
  an optional column Number

Rule: template-result-and-failure-keys: At most one Template exists per Name, one Filling per Subject, one Rendering per Template and Subject, and one Failure per Subject.
Rule: liquid-subset: Uses the built-in tags, expressions, and filters of the installed LiquidJS engine with no custom author tags or filters (the `raw` filter remains an ordinary identity filter that never disables escaping; Liquid raw blocks remain supported). `include`, Liquid `layout`, and `cycle` are unsupported; `render` requires one quoted literal nonempty template name not beginning with `/`, `./`, or `../`, supports named `key: value` arguments with safe ASCII identifier names other than `__proto__` in Liquid's isolated local scope plus global context, and rejects `with` and `for`; every context property access in every expression must use literal segments (dot identifiers, quoted bracket members, or literal numeric indexes, rejecting bracket expressions such as `collections[which]`). Unknown tags and filters are syntax errors, and every source is checked in full including unexecuted branches.
Rule: strict-variables: `strictVariables` is enabled; an undefined value is allowed only where LiquidJS's `lenientIf` permits one optional value (`if`, `elsif`, or `unless` condition, or input to `default`), and otherwise refuses `UNDEFINED_VARIABLE`.
Rule: strings-and-identities: Template names (distinct from Template identities), subjects, sources, outputs, and diagnostic source labels (distinct from scanned HTML Source identities) are arbitrary JavaScript strings; origins (identities that may own registered template names), channels (coordination channels distinguishing similar attempts), messages, and SHA-256 digests are well-formed Unicode strings; lines and columns are positive safe integers; Template, Filling, and Rendering identities are deterministic injective length-prefixed encodings (a Template keeps its identity when its source changes, a Filling keeps its identity for its subject, and a Rendering keeps its identity for its exact `(template, subject)` pair).
```

## Actions

```actions
define(name: String, source: String) : returns (template: Template, changed: Flag)
  where another origin owns name and source differs
  then
    refuses TEMPLATE_NAME_TAKEN "Another source already owns this template name."
  where source is not valid Liquid in the supported engine
  then
    refuses TEMPLATE_SYNTAX "This Liquid template cannot be parsed."
  where source uses a Liquid feature excluded above
  then
    refuses UNSUPPORTED_TEMPLATE "This Liquid feature is unsupported because its dependencies or escaping cannot be determined."
  where some template has name and exactly source
  then
    produce that template and changed false
    returns template, changed
  where source is valid, supported, and different
  then
    replace any template with name and its direct metadata
    returns template, changed

register(name: String, source: String, origin: String) : returns (template: Template, changed: Flag)
  where origin is not Text
  then
    refuses INVALID_TEMPLATE_ORIGIN "A template origin must be well-formed text."
  where another origin owns name
  then
    refuses TEMPLATE_NAME_TAKEN "Another source already owns this template name."
  where source is not valid Liquid in the supported engine
  then
    refuses TEMPLATE_SYNTAX "This Liquid template cannot be parsed."
  where source uses a Liquid feature excluded above
  then
    refuses UNSUPPORTED_TEMPLATE "This Liquid feature is unsupported because its dependencies or escaping cannot be determined."
  where true
  then
    atomically claim name for origin, define or replace its source, and return template and changed
    returns template, changed

forget(name: String) : returns (template: Template)
  where no template has name
  then
    refuses TEMPLATE_NOT_FOUND "There is no such template."
  where some template has name
  then
    delete that template and renderings directly of it
    release its registered origin if present
    returns template

renderSource(subject: String, source: String, context: Values, trusted: Paths, sourceName?: String, sourceLine?: Number) : returns (filling: Filling, output: String)
  where source is not valid Liquid in the supported engine
  then
    replace any Failure for subject with code TEMPLATE_SYNTAX and any available location
    refuses TEMPLATE_SYNTAX "This Liquid template cannot be parsed."
  where source uses a Liquid feature excluded above
  then
    replace any Failure for subject with code UNSUPPORTED_TEMPLATE and any available location
    refuses UNSUPPORTED_TEMPLATE "This Liquid feature is unsupported because its dependencies or escaping cannot be determined."
  where a trusted entry is not an exact path or wildcard declaration as defined above
  then
    replace any Failure for subject with code INVALID_TRUSTED_PATH and any available location
    refuses INVALID_TRUSTED_PATH "A trusted path must contain one or more literal string segments."
  where an exact trusted path or selected wildcard value does not name an own string value
  then
    replace any Failure for subject with code INVALID_TRUSTED_VALUE and any available location
    refuses INVALID_TRUSTED_VALUE "A trusted path must name a string in the supplied context."
  where some literal name in the source's tree is not defined
  then
    replace any Failure for subject with code USED_TEMPLATE_NOT_FOUND and any available location
    refuses USED_TEMPLATE_NOT_FOUND "A rendered template is not defined."
  where the source's tree is recursive
  then
    replace any Failure for subject with code RECURSIVE_TEMPLATE and any available location
    refuses RECURSIVE_TEMPLATE "The template dependency tree is recursive."
  where strict evaluation reads an undefined value
  then
    replace any Failure for subject with code UNDEFINED_VARIABLE and any available location
    refuses UNDEFINED_VARIABLE "This Liquid template reads a context value that is not defined."
  where evaluation otherwise fails
  then
    replace any Failure for subject with code TEMPLATE_FAILED and any available location
    refuses TEMPLATE_FAILED "This Liquid template could not be evaluated."
  where evaluation succeeds
  then
    replace any filling for subject with its dependency snapshot
    clear any Failure for subject
    returns filling, output

renderTemplate(template: Template, subject: String, context: Values, trusted: Paths) : returns (rendering: Rendering, output: String)
  where template is not in Templates
  then
    replace any Failure for subject with code TEMPLATE_NOT_FOUND and any available location
    refuses TEMPLATE_NOT_FOUND "There is no such template."
  where a trusted entry is not an exact path or wildcard declaration as defined above
  then
    replace any Failure for subject with code INVALID_TRUSTED_PATH and any available location
    refuses INVALID_TRUSTED_PATH "A trusted path must contain one or more literal string segments."
  where an exact trusted path or selected wildcard value does not name an own string value
  then
    replace any Failure for subject with code INVALID_TRUSTED_VALUE and any available location
    refuses INVALID_TRUSTED_VALUE "A trusted path must name a string in the supplied context."
  where some literal name in the template's tree is not defined
  then
    replace any Failure for subject with code USED_TEMPLATE_NOT_FOUND and any available location
    refuses USED_TEMPLATE_NOT_FOUND "A rendered template is not defined."
  where the template's tree is recursive
  then
    replace any Failure for subject with code RECURSIVE_TEMPLATE and any available location
    refuses RECURSIVE_TEMPLATE "The template dependency tree is recursive."
  where strict evaluation reads an undefined value
  then
    replace any Failure for subject with code UNDEFINED_VARIABLE and any available location
    refuses UNDEFINED_VARIABLE "This Liquid template reads a context value that is not defined."
  where evaluation otherwise fails
  then
    replace any Failure for subject with code TEMPLATE_FAILED and any available location
    refuses TEMPLATE_FAILED "This Liquid template could not be evaluated."
  where evaluation succeeds
  then
    replace any rendering for template and subject with its dependency snapshot
    clear any Failure for subject
    produce rendering and output
    returns rendering, output

attemptSource(subject: String, source: String, context: Values, trusted: Paths, sourceName?: String, sourceLine?: Number) : returns (status: AttemptStatus, filling?: Filling, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)
  where renderSource would succeed
  then
    make the same state transition as renderSource and set status to rendered
    returns status, filling, output, code, message, source, line, column
  where renderSource would refuse with a declared template failure
  then
    make the same Failure transition as renderSource without refusing and set status to failed
    returns status, filling, output, code, message, source, line, column

attemptTemplate(channel: String, template: Template, subject: String, context: Values, trusted: Paths) : returns (status: AttemptStatus, rendering?: Rendering, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)
  where renderTemplate would succeed
  then
    make the same state transition as renderTemplate and set status to rendered; channel distinguishes independently coordinated callers without changing the result
    returns status, rendering, output, code, message, source, line, column
  where renderTemplate would refuse with a declared template failure
  then
    make the same Failure transition as renderTemplate without refusing and set status to failed; channel distinguishes independently coordinated callers without changing the result
    returns status, rendering, output, code, message, source, line, column
```

## Queries

```queries
_template (name: String) : optional (template: Template, digest: String)
  Returns the current Template for the name, or no row when the name has no
  current Template.

_uses (owner: Owner) : many (used: String)
  A use is one supported literal render name. Returns the direct uses of a
  Template or Filling, with no specified order. A Rendering or unknown owner
  returns no rows.

_tree (owner: Owner) : many (used: String)
  Returns the transitive use closure of a Template, Filling, or Rendering in
  depth-first, first-mention order, with each name once. For a Template, the
  result describes its current source and currently defined tree. For a Filling
  or Rendering, it is the tree snapshot used by that successful evaluation;
  redefining or forgetting a template does not rewrite the snapshot. An unknown
  owner returns no rows.

_usedBy (name: String) : many (owner: Owner)
  Returns Template and Filling owners that directly use the name. An unknown name
  returns no rows. No order is specified.

_reads (owner: Owner) : many (path: Keys)
  A read is a nonempty literal context path. It means that the value at the path,
  or a descendant of that value, may be inspected; the prefix meaning accounts
  for values passed as render arguments. Analysis includes partials, render
  arguments, assignments, and local scopes: a partial's global reads contribute
  to its caller, but a partial argument does not become a false global read.
  Returns unique paths in ascending lexicographic path order and a fresh Keys
  list in every row. For a Template, the paths describe its current source and
  currently defined tree. For a Filling or Rendering, they are the effective-read
  snapshot used by that successful evaluation; redefining or forgetting a
  template does not rewrite the snapshot. An unknown owner returns no rows.
  Apart from these fresh path lists, query rows contain no mutable values.

_failure (subject: String) : optional (code: Code, message: String, templateName?: String, line?: Number, column?: Number)
  Returns the latest failed renderSource or renderTemplate for exactly the subject, or no row
  when none is recorded. The code is one of the declared refusal codes, and message includes
  safe failure-specific context when available.
  templateName, line, and column are present and undefined when no corresponding
  location is available.

_failureLocation (subject: String, fallbackSource: String) : optional (source: String, line?: Number, column?: Number)
  Returns no row when the subject has no recorded failure. For a recorded
  failure, resolves a named location to that source and otherwise uses
  fallbackSource. This lets a host composition report one diagnostic without
  duplicating source-selection policy. Line and column are present and undefined
  when unavailable.

_filling (subject: String) : optional (filling: Filling, output: String)
  Returns the last successful filling for the subject, or no row when that result
  is absent.

_rendering (template: Template, subject: String) : optional (rendering: Rendering, output: String)
  Returns the last successful rendering for the template-and-subject key, or no
  row when that result is absent.

_of (rendering: Rendering) : optional (template: Template, subject: String, output: String)
  Returns the last successful result for the Rendering identity, or no row when
  that identity is unknown or absent.
```
