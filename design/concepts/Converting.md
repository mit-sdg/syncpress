# Converting

## Purpose

Convert Markdown to HTML or pass verbatim text through unchanged, while keeping
independent, reusable results for named parts of a subject.

## Principle

Ada declares an explicit Markdown profile with tables, footnotes,
strikethrough, autolinks, raw HTML, generated heading IDs, and an excerpt separator. Each option changes
only its advertised syntax. Converting two parts of one subject keeps both
results. Repeating an unchanged conversion reuses it. A separator creates an
excerpt even when it occurs at the beginning; no separator means no excerpt. A
verbatim profile returns its source exactly. Replacing a profile revokes its old
identity and conversions, and an unknown profile is refused.

## Types

```types
opaque Kind
  One of `"markdown"` or `"verbatim"`.
  The kind selects the engine; a profile's name never does.
  Markdown uses Marked 18.0.7's non-pedantic block and inline grammar, emits synchronous HTML, and does not turn single newlines into hard breaks. Fenced code, headings, lists, links, CommonMark angle-bracket autolinks, and the other base Markdown forms are always available; GFM task-list markers remain literal text.
  A verbatim profile requires no extensions, `raw` true, and `headingIds` false, and its output is the exact source; its separator still controls excerpts.

opaque Extension
  One of `"tables"`, `"footnotes"`, `"strikethrough"`, or `"autolinks"`.
  `tables` recognizes GFM pipe tables; `strikethrough` recognizes GFM `~~text~~` deletion; `autolinks` recognizes GFM bare web addresses and email addresses without governing base angle-bracket autolinks; `footnotes` recognizes case-insensitive ASCII labels made from letters, digits, `_`, and `-` (`[^label]` references and `[^label]: text` definitions with optional 4-space or tab continuations requiring content and unique case-folded labels; referenced definitions are removed from their written position and emitted in first-reference order in a final `section.footnotes` with distinct backlinks for repeated references; undefined references remain literal and unreferenced definitions emit nothing).

opaque Extensions
  A list of distinct `Extension` values (`List<Extension>`).
  Only the four extension names are accepted; extensions are a set where declaration order is irrelevant, a duplicate is malformed, and declaration copies its options.
```

## State

```state
a set of Profiles with
  a name String
  a kind Kind
  an extensions set of Extension
  a raw Flag
  a headingIds Flag
  a separator String

a set of Conversions with
  a subject String
  a part String
  a profile Profile
  a source String
  a digest String
  an output String
  an optional excerpt String

Rule: current-profile-and-conversion-keys: At most one current Profile exists per Name, and at most one Conversion exists per Subject and Part.
Rule: string-vocabulary: Profile names are nonempty JavaScript strings distinct from Profile identities; subjects, parts, separators, sources, outputs, and excerpts are JavaScript strings; digests are SHA-256 digests of the exact source.
Rule: markdown-options: With `raw` true, authored HTML is copied into the generated HTML; with `raw` false, authored inline and block HTML is HTML-escaped while Markdown-generated HTML remains markup (encoding control, not sanitization). With `headingIds` true, every Markdown heading receives a unique `id` using GitHub heading slug semantics with distinct IDs for repeated headings; with `headingIds` false, no generated `id` is added.
Rule: excerpt-separator: An empty separator disables excerpts; otherwise the first exact, case-sensitive occurrence splits the source, and the excerpt is the independently converted prefix excluding the separator (so a separator at the beginning produces a present empty excerpt and one at the end converts the whole prefix), while the separator remains part of the full source and is converted rather than removed. Conversion does not evaluate Liquid or any other template notation.
Rule: stable-identities-and-cache: Profile identity is the SHA-256 digest of a canonical tuple containing its name and normalized settings, and Conversion identity is the SHA-256 digest of the canonical `(subject, part)` tuple, both stable across concept instances; cache equality compares the source text itself rather than relying on digest equality alone.
```

## Actions

```actions
declareProfile(name: String, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag, separator: String) : returns (profile: Profile, changed: Flag)
  where name, kind, extensions, raw, headingIds, or separator has the wrong value kind; name is empty; or an extension is duplicated
  then
    refuses INVALID_PROFILE "This rendering profile is malformed."
  where kind is not markdown or verbatim
  then
    refuses UNSUPPORTED_PROFILE_KIND "This rendering profile kind is not supported."
  where an extension is not tables, footnotes, strikethrough, or autolinks
  then
    refuses UNSUPPORTED_EXTENSION "This Markdown extension is not supported."
  where a verbatim profile has extensions, raw false, or headingIds true
  then
    refuses INCOMPATIBLE_PROFILE "A verbatim profile requires no extensions, raw true, and headingIds false."
  where the named profile has the same normalized settings
  then
    produce that profile and changed false
    returns profile, changed
  where the named profile is new or has different normalized settings
  then
    revoke any previous profile with name and remove every conversion made with it
    add the new profile with copied, normalized settings
    returns profile, changed

convert(subject: String, part: String, profile: Profile, source: String) : returns (conversion: Conversion, output: String)
  where profile is not a current profile
  then
    refuses PROFILE_NOT_FOUND "There is no such current rendering profile."
  where subject, part, or source is not text
  then
    refuses INVALID_CONVERSION_INPUT "A conversion subject, part, and source must be text."
  where the slot has this profile and exact source
  then
    produce its stored conversion and output
    returns conversion, output
  where Markdown processing fails
  then
    leave any prior Conversion in that Subject and Part unchanged
    refuses CONVERSION_FAILED "This text could not be converted."
  where conversion succeeds and is not cached
  then
    atomically replace the conversion for subject and part
    returns conversion, output

removeConversions(subject: String) : returns (subject: String, count: Number)
  where subject is not text
  then
    refuses INVALID_SUBJECT "A conversion subject must be text."
  where subject is text
  then
    remove every conversion for subject
    produce subject and how many were removed
    returns subject, count
```

## Queries

```queries
_profile (name: String) : optional (profile: Profile, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag, separator: String)
  Returns only the current Profile for the name, or no row when the name has no
  current Profile. The extensions list is a fresh copy. No query returns a
  mutable value that aliases stored state.

_conversion (conversion: Conversion) : optional (subject: String, part: String, profile: Profile, digest: String, output: String)
  Looks up a current Conversion identity. An identity with no current record
  returns no row.

_for (subject: String, part: String) : optional (conversion: Conversion, profile: Profile, digest: String, output: String)
  Returns the current conversion in the subject-and-part slot, or no row when
  the slot has no current record.

_excerpt (subject: String, part: String) : optional (conversion: Conversion, excerpt: String)
  Returns no row when the slot has no current conversion or its source contained
  no separator. A separator at the beginning produces a row with an empty
  excerpt.
```
