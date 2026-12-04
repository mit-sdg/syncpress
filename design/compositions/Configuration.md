# Configuration

Configuration governs how `site.yaml` is validated against Syncpress's
declarative structural schema, how YAML and domain-policy failures are reported
with exact YAML coordinates, and how each accepted policy section is distributed
to its authoritative domain concept before source staging begins.

## Schema acceptance and problem reporting

`/site/build` and `/site/inspect` load `site.yaml` through `Configuring.load`
using the declarative [Syncpress configuration schema](computation:syncpressConfigSchema),
which encodes allowed top-level, `paths`, and `deploy` keys, defaults, portable
relative `paths.*`, canonical `site.basePath`, canonical HTTP(S) `site.origin`, an
`open` `site` mapping whose other keys (such as `title` and `description`) hold their
configured values, `defaults[]` glob-and-mapping shape, schema defaults for
`deploy.feed.path` (`feed.xml`) and each pagination `template` (`page.html`), `deploy` switches and `feed` structural
shape (`feed` is `disableable`, so a literal `false` behaves exactly like an omitted
feed), and the cross-field constraint that `deploy.sitemap: true` requires
`site.origin`. When `Configuring.load` returns status `"invalid"`,
[DiagnoseLoadedConfigurationProblems](reaction:fullSite.configuration.DiagnoseLoadedConfigurationProblems)
reads every accumulated row in `Configuring._problems` and reports it to
`Diagnosing` under source `site.yaml` with its exact YAML line and column.

[SettingsDocument](view:fullSite.configuration.SettingsDocument) answers the
settings root's `site.yaml` file and its UTF-8 text when `Filing` has loaded that
file and it decodes as UTF-8, and answers no row otherwise. `Build.md`'s Wave 1
reads it, rather than a continuation, to decide whether `Configuring.load` may run.

Because `Configuring` populates `_accepted` only when all schema rules pass,
[AcceptedConfigFile](view:fullSite.configuration.AcceptedConfigFile) holds only
after positive schema acceptance, and every downstream section reader—
[SiteSettings](view:fullSite.configuration.SiteSettings) (projecting both
normalized `site` values and canonical `base` via
[base path](computation:siteBasePath)),
[ConfiguredPaths](view:fullSite.configuration.ConfiguredPaths),
[ConfiguredMarkdown](view:fullSite.configuration.ConfiguredMarkdown), and
[ConfiguredDeploy](view:fullSite.configuration.ConfiguredDeploy)—projects from
that accepted document. [SiteUrl](view:fullSite.configuration.SiteUrl) projects
a canonical, unprefixed site-absolute route into deployed URL space by
prepending `SiteSettings`'s `base` unconditionally once via
[site URL projection](computation:projectSiteUrl) (used only for final layout
rebasing and redirect output, never for `page.url` or collection card `url`),
and [AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl) projects
canonical routes under [origin presence](computation:hasSiteOrigin),
[site origin](computation:siteOrigin), and `base` via
[absolute site URL projection](computation:projectAbsoluteSiteUrl).

## Domain policy distribution

When `Configuring.load` returns status `"accepted"`, Syncpress fans out
domain-owned policy declarations in parallel so independent domain validation
errors accumulate before the Configuration Gate in `Build.md`:

- [DeclareMarkdownProfiles](reaction:fullSite.configuration.DeclareMarkdownProfiles)
  extracts [extensions](computation:markdownExtensions),
  [raw HTML mode](computation:markdownRaw), and
  [heading-ID mode](computation:markdownHeadingIds) to declare both the
  `markdown` and `verbatim` profiles in `Converting.declareProfile`.
- [DeclareImagePolicy](reaction:fullSite.configuration.DeclareImagePolicy)
  extracts [widths](computation:imageWidths) and
  [formats](computation:imageFormats) to configure `Transcoding.configurePolicy`.
- [DeclareCollections](reaction:fullSite.configuration.DeclareCollections)
  iterates `Configuring._entries` under `["collections"]` and extracts each
  collection's [selector](computation:collectionSelector),
  [direction](computation:collectionDirection), optional
  [sort presence](computation:hasCollectionSort) and
  [sort field](computation:collectionSort), and optional
  [condition presence](computation:hasCollectionCondition) and
  [condition predicate](computation:collectionCondition) to declare it in
  `Cataloging.declare`.
- [DeclareRedirects](reaction:fullSite.configuration.DeclareRedirects) iterates
  `Configuring._entries` under `["deploy", "redirects"]` and declares each rule
  in `Redirecting.declare` using [text extraction](computation:asTextValue).
- [DeclarePaginationSeries](reaction:fullSite.configuration.DeclarePaginationSeries)
  iterates `Configuring._entries` under `["deploy", "pagination"]` and declares
  each series in `Paginating.declare` using
  [per-page extraction](computation:paginationPerPage) and
  [route extraction](computation:paginationField).

## Source-located domain policy diagnostics

Each of the five domain declaration actions reports expected author mistakes as
`status: "invalid"` with its own `code` and `detail` rather than refusing, so
independent errors across sections accumulate without interrupting
`DeliveryArbitration`. Each action gets its own typed reaction that matches that
action's invalid response and binds its fields directly; no shared reaction
classifies a generic result. Every reaction passes the originating YAML entry
key (`name` from `Cataloging.declare`, `from` from `Redirecting.declare`, `name`
from `Paginating.declare`, or empty text for the singleton `markdown` and
`images` sections) and the response `code` to
[policy-failure path](computation:domainPolicyFailurePath), looks up the exact
`(line, column)` via `Configuring._location`, and reports the bound `code` and
`detail` to `Diagnosing` under source `site.yaml`. Passing the originating entry
key guarantees that two sibling entries returning identical error codes locate
their own YAML nodes distinctly.

- [DiagnoseMarkdownProfileFailures](reaction:fullSite.configuration.DiagnoseMarkdownProfileFailures)
  matches `Converting.declareProfile` responses with `status: "invalid"` for the
  `markdown` and `verbatim` profiles (section `markdown`, empty entry key).
- [DiagnoseImagePolicyFailures](reaction:fullSite.configuration.DiagnoseImagePolicyFailures)
  matches `Transcoding.configurePolicy` responses with `status: "invalid"`
  (section `images`, empty entry key).
- [DiagnoseCollectionFailures](reaction:fullSite.configuration.DiagnoseCollectionFailures)
  matches `Cataloging.declare` responses with `status: "invalid"` (section
  `collections`, entry key `name`).
- [DiagnoseRedirectFailures](reaction:fullSite.configuration.DiagnoseRedirectFailures)
  matches `Redirecting.declare` responses with `status: "invalid"` (section
  `deploy.redirects`, entry key `from`).
- [DiagnosePaginationFailures](reaction:fullSite.configuration.DiagnosePaginationFailures)
  matches `Paginating.declare` responses with `status: "invalid"` (section
  `deploy.pagination`, entry key `name`).

```computations
asTextValue(value: Configuring.Value) : String
  Extracts a well-formed text value from a normalized Configuring.Value, returning empty text when not text.

siteBasePath(site: Configuring.Value) : String
  Extracts the normalized canonical `basePath` directory route from accepted `site` configuration (default `"/"`).

siteOrigin(site: Configuring.Value) : String
  Extracts the normalized HTTP(S) `origin` from accepted `site` configuration, or empty text when omitted.

projectSiteUrl(base: String, target: String) : String
  Prepends a canonical `site.basePath` directory prefix unconditionally once to a canonical, unprefixed site-absolute target URL (`"/"` maps to `base`, `"/rest"` maps to `base + "rest"`, and `base == "/"` leaves `target` unchanged without stripping or deduplicating segments that match `base`), or returns empty text when unprojectable.

projectAbsoluteSiteUrl(base: String, origin: String, address: String) : String
  Combines a valid `site.origin`, `site.basePath`, and a canonical, unprefixed route into an absolute HTTP(S) URL (always prepending `base` once without stripping), or returns empty text when unprojectable.

markdownExtensions(markdown: Configuring.Value) : Converting.Extensions
  Extracts the configured Markdown extension list from accepted `markdown` configuration.

markdownRaw(markdown: Configuring.Value) : Flag
  Extracts the `raw` HTML flag from accepted `markdown` configuration.

markdownHeadingIds(markdown: Configuring.Value) : Flag
  Extracts the `headingIds` flag from accepted `markdown` configuration.

imageWidths(images: Configuring.Value) : Transcoding.Widths
  Extracts the configured responsive target widths list from accepted `images` configuration.

imageFormats(images: Configuring.Value) : Transcoding.Formats
  Extracts the configured responsive output formats list from accepted `images` configuration.

collectionSelector(entry: Configuring.Value) : String
  Extracts the required glob `match` string from one collection entry.

collectionDirection(entry: Configuring.Value) : Cataloging.Direction
  Extracts the normalized `sort.order` direction (`"asc"` or `"desc"`, defaulting to `"asc"`) from one collection entry.

hasCollectionSort(entry: Configuring.Value) : Flag
  Reports whether one collection entry declares `sort.by`.

collectionSort(entry: Configuring.Value) : String
  Extracts the `sort.by` dotted field string from one collection entry.

hasCollectionCondition(entry: Configuring.Value) : Flag
  Reports whether one collection entry declares a `where` condition.

collectionCondition(entry: Configuring.Value) : Cataloging.Condition
  Normalizes one collection entry's `where` mapping into a Cataloging Condition record.

paginationPerPage(entry: Configuring.Value) : Number
  Extracts the configured `perPage` value from one accepted `deploy.pagination` entry.

domainPolicyFailurePath(section: String, entryKey: String, code: String) : Configuring.Keys
  Maps a failing domain policy declaration's YAML section (`"markdown"`, `"images"`, `"collections"`, `"deploy.redirects"`, or `"deploy.pagination"`), its originating YAML entry key (`name`, `from`, or `""` for singleton sections), and its failure `code` to the exact YAML key path in `site.yaml` for `Configuring._location` lookup.
```
