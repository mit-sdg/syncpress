# Governing

## Purpose

Give static publication one authoritative, location-aware interpretation of its
site policy, so malformed or unsupported settings cannot silently acquire
meaning.

## Principle

Ada assesses a configuration that selects `public-dist`, defines site data,
source defaults, a collection, Markdown and image settings, enables a deployment
marker, and defines one redirect. The complete admitted policy is normalized and
has no problems. She changes the returned policy, but a later read remains
unchanged. She then assesses a replacement with an escaping output path and a
redirect cycle. The action refuses after atomically replacing the assessment;
both source-located problems become current and none of the earlier policy is
admitted. Repeating that source adds no duplicate problem.

## Types

```types
opaque Values
  A recursive JSON/YAML-like value: `null`, boolean (`Flag`), finite number (`Number`), JavaScript string (`String`), list of `Values`, or a mapping whose JavaScript-string keys map to `Values` with no implied key order.

opaque Policy
  A normalized Syncpress policy mapping (`Map<String, Values>`).

opaque Condition
  A normalized collection condition mapping satisfying the catalog condition contract.

opaque Direction
  One of `"asc"` or `"desc"`.

opaque Code
  The stable configuration problem code `"INVALID_CONFIGURATION"`.

opaque Problem
  A source-located policy problem record `{ code: Code, message: String, line: Number, column: Number }` whose `message` is well-formed Unicode text (`Text`).
```

## State

```state
a set of Assessments with
  a source String
  a policy Policy
  a problems seq of Problem

Rule: policy-validation: Configured default and collection matches must be portable globs, and collection sort fields and conditions must satisfy the catalog field and condition contracts, with failures reported as policy problems at their YAML locations; an accepted `site.origin` with a trailing slash is stored without that slash; assessment source, diagnostic messages, Markdown separators, projected default and collection match text, and path, address, origin, and field values are well-formed Unicode strings (`Text`), while names are JavaScript strings.
```

## Actions

```actions
assess(source: String) : returns (policy: Policy, sources: Values)
  where true
  then
    replace the current assessment with the parsed Syncpress policy and every policy problem
    returns policy, sources
  where the replacement has problems
  then
    refuses INVALID_CONFIGURATION "The assessed site configuration is invalid."
  where the replacement has no problems
  then
    produce a copy of its policy and the content, templates, and public source plan
    returns policy, sources
```

## Queries

```queries
_policy () : optional (policy: Policy)
  Returns no row for an invalid assessment. Every policy projection below uses
  this absence rule and returns deep copies, so partial policy never becomes
  operational.

_paths () : optional (content: String, templates: String, public: String, assets: String, output: String)
  Projects the effective project paths.

_sources () : many (name: String, path: String)
  Reproduces the content, templates, and public source plan returned by
  successful `assess`, in that fixed order, without requiring reassessment. An
  invalid assessment produces no rows.

_site () : optional (site: Values, base: String)
  Projects normalized site values and the canonical base address.

_origin () : optional (origin: String)
  Returns the normalized origin when one is configured.

_markdown () : optional (extensions: Values, raw: Flag, headingIds: Flag, separator: String)
  Projects the effective Markdown policy.

_images () : optional (widths: Values, formats: Values)
  Projects the effective image policy.

_defaults () : many (index: Number, text: String, values: Values)
  Projects normalized default rules with their declaration indexes.

_collections () : many (name: String, match: String, direction: Direction, sort: String | null, condition: Condition | null)
  Projects normalized collection policies.

_deployment () : optional (nojekyll: Flag, requireNotFound: Flag, sitemap: Flag)
  Projects the effective deployment switches.

_publishing () : optional (policy: Policy)
  Projects the complete publishing policy.

_problems () : many (code: Code, message: String, line: Number, column: Number)
  Lists retained problems in parser discovery order. An invalid policy remains
  as assessment evidence after `assess` refuses `INVALID_CONFIGURATION`, giving
  callers a stable refusal while reactions can report every problem.
```
