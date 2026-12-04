# Converting

## Purpose

Convert Markdown text to HTML under declared explicit profiles (extensions,
raw-HTML handling, and unique GitHub-style heading IDs) or pass verbatim text
through unchanged for named parts of opaque subjects, rather than selecting
excerpts from unrendered documents or evaluating template syntax.

## Principle

Ada declares a `markdown` profile with tables, footnotes, strikethrough,
autolinks, raw HTML enabled, and generated heading IDs, plus a `verbatim`
profile. Converting a page's `excerpt` part and later its `body` part retains
both conversions independently. Repeating an identical conversion reuses the
cached result. A verbatim profile returns its exact source text. Replacing a
named profile with different settings revokes its prior identity and
conversions; invalid profile settings return status `invalid` without changing
existing profiles.

## Types

```types
external Subject
  Opaque identity of the source entity whose named text parts are converted.

opaque Kind
  One of `"markdown"` or `"verbatim"`. Kind selects the engine; profile name does not. Markdown uses CommonMark/Marked non-pedantic block and inline grammar without turning single newlines into hard breaks (`breaks: false`) and keeps GFM task-list markers (`- [x]`) literal. A verbatim profile requires empty `extensions`, `raw` true, and `headingIds` false, and returns its exact source unchanged.

opaque Extension
  One of `"tables"`, `"footnotes"`, `"strikethrough"`, or `"autolinks"`.

opaque Extensions
  An ordinary dense list of distinct `Extension` values (`List<Extension>`); order is insignificant and duplicates are invalid.

opaque ProfileStatus
  One of `"declared"` or `"invalid"`.

opaque ConvertStatus
  One of `"converted"` or `"failed"`.
```

## State

```state
a set of Profiles with
  a unique name String
  a kind Kind
  an extensions set of Extension
  a raw Flag
  a headingIds Flag

a set of Conversions with
  a subject Subject
  a part String
  a profile Profile
  a source String
  a digest String
  an output String
  unique subject and part

Rule: markdown-extensions: Each declared Markdown extension toggles one explicit grammar behavior: `tables` enables GFM pipe tables (`<table>`/`<thead>`/`<tbody>`/`<tr>`/`<th>`/`<td>` with column alignment) and leaves pipe-table syntax as ordinary paragraphs when disabled; `strikethrough` converts `~~text~~` into `<del>text</del>` and leaves double tildes literal when disabled; `autolinks` converts bare GFM URLs and email addresses outside code spans and links into `<a>` hyperlinks while leaving bare text literal when disabled (CommonMark `<https://...>` angle-bracket autolinks remain part of the base grammar); `footnotes` converts inline footnote references (`[^id]`) and footnote definitions (`[^id]: ...`) into linked superscript footnote references and a deterministic `<section class="footnotes">` list with backlinks at the end of the converted output while leaving footnote markers and definitions as ordinary text/link syntax when disabled.
Rule: markdown-options: With `raw` true, authored HTML passes into generated HTML; with `raw` false, authored inline and block HTML is HTML-escaped while Markdown-generated HTML stays markup. With `headingIds` true, every Markdown heading receives a unique GitHub-style slug `id` with `-1`, `-2`, ... suffixes for repeats within one conversion; with `headingIds` false, no `id` is generated.
Rule: stable-identities-and-cache: Profile identity is the SHA-256 digest of its canonical `(name, normalized settings)` tuple, and Conversion identity is deterministically derived from `(subject, part)`; cache reuse compares exact `source` text rather than `digest` alone.
Rule: no-template-or-excerpt-logic: Converting neither evaluates Liquid nor splits excerpt boundaries.
```

## Actions

```actions
declareProfile (name: String, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag) : returns (status: ProfileStatus, profile?: Profile, changed?: Flag, code?: String, detail?: String)
  where name is not nonempty well-formed text, extensions is not a dense list of distinct strings, or raw or headingIds is not a boolean
  then
    leave Profiles and Conversions unchanged and set status to invalid with code INVALID_PROFILE and detail
    returns status, profile, changed, code, detail
  where name, extensions, raw, and headingIds have valid value kinds and kind is neither markdown nor verbatim
  then
    leave Profiles and Conversions unchanged and set status to invalid with code UNSUPPORTED_PROFILE_KIND and detail
    returns status, profile, changed, code, detail
  where name, kind, extensions, raw, and headingIds have valid kinds and any entry in extensions is not tables, footnotes, strikethrough, or autolinks
  then
    leave Profiles and Conversions unchanged and set status to invalid with code UNSUPPORTED_EXTENSION and detail
    returns status, profile, changed, code, detail
  where kind is verbatim, extensions contains only valid names, and either extensions is nonempty, raw is false, or headingIds is true
  then
    leave Profiles and Conversions unchanged and set status to invalid with code INCOMPATIBLE_PROFILE and detail
    returns status, profile, changed, code, detail
  where all inputs are valid and compatible and a Profile has name with the same normalized settings
  then
    retain that Profile unchanged with status declared and changed false
    returns status, profile, changed, code, detail
  where all inputs are valid and compatible and no Profile for name matches the normalized settings
  then
    revoke any prior Profile for name along with every Conversion made with it, store the new Profile with copied normalized settings, and set status declared and changed true
    returns status, profile, changed, code, detail

convert (subject: Subject, part: String, profile: Profile, source: String) : returns (status: ConvertStatus, conversion?: Conversion, output?: String, code?: String, detail?: String)
  where profile is not in Profiles
  then
    refuses CONVERT_PROFILE_NOT_FOUND "There is no such current rendering profile."
  where profile is in Profiles and (part or source is not well-formed text)
  then
    refuses CONVERT_INVALID_INPUT "A conversion part and source must be well-formed text."
  where profile is in Profiles, part and source are text, and a Conversion for (subject, part) already uses profile and the exact same source
  then
    reuse that Conversion and its output with status converted
    returns status, conversion, output, code, detail
  where profile is in Profiles, part and source are text, no cached Conversion matches, and Markdown processing fails
  then
    leave any prior Conversion for (subject, part) unchanged and set status to failed with code CONVERSION_FAILED and detail
    returns status, conversion, output, code, detail
  where profile is in Profiles, part and source are text, no cached Conversion matches, and conversion succeeds
  then
    atomically replace the Conversion for (subject, part) with exact source, SHA-256 digest, and HTML output and set status to converted
    returns status, conversion, output, code, detail

removeConversions (subject: Subject) : returns (subject: Subject, count: Number)
  where true
  then
    remove every Conversion belonging to subject and count those removed as count
    returns subject, count
```

## Queries

```queries
_profile (name: String) : optional (profile: Profile, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag)
  answers the current Profile for exact name with a fresh copy of extensions
  answers no row when name is not well-formed text or has no current Profile

_conversion (conversion: Conversion) : optional (subject: Subject, part: String, profile: Profile, digest: String, output: String)
  answers the current Conversion facts for an exact Conversion identity
  answers no row when conversion is unknown or removed

_for (subject: Subject, part: String) : optional (conversion: Conversion, profile: Profile, digest: String, output: String)
  answers the current Conversion in the (subject, part) slot
  answers no row when part is not well-formed text or the slot has no Conversion
```
