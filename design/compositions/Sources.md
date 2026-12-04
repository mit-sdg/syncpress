# Sources

Sources governs how loaded project trees become templates, layered content
documents, authored route claims, pre-Liquid excerpts, collection cards, and
staged `public/` files. All Syncpress-specific source publication policies—
matching `defaults[]` globs, admitting or withholding pages via `build.publish`,
choosing explicit `build.route` versus derived routes, selecting pre-Liquid
excerpts via `markdown.excerptSeparator`, and shaping collection cards—live here
rather than inside `Layering`, `Routing`, `Converting`, or `Cataloging`.

## Templates and text decoding

Wave 2 in `Build.md` enforces symlink containment and full pairwise disjointness
across `{settings, content, templates, public, PublicationPlace}` via
`Locating._overlapping` before loading any `Filing` root, so `content/`,
`templates/`, and `public/` trees in `Filing` are strictly isolated from one
another and from `site.yaml` and output. Once `templates` and `content` load
into `Filing`,
[DefineLoadedTemplates](reaction:fullSite.sources.DefineLoadedTemplates) defines
every UTF-8 file under `Filing("templates")` into `Templating.define` using its
root-relative path (with `Filing` remaining the sole authority over template
path uniqueness). Syntax or static-subset errors return `status: "invalid"` and
are reported at the template's path by
[DiagnoseTemplateDefinitionErrors](reaction:fullSite.sources.DiagnoseTemplateDefinitionErrors).
Any template file or `.md`/`.html` content file whose bytes are not valid UTF-8
is reported by
[DiagnoseUndecodableSourceText](reaction:fullSite.sources.DiagnoseUndecodableSourceText).

## Parsing, default matching, and layering

[ContentDocumentFile](view:fullSite.sources.ContentDocumentFile) selects every
`.md` and `.html` file under `Filing("content")` using
[portable glob matching](computation:patternMatches). When the `content` root
finishes loading,
[ParseLoadedContentDocuments](reaction:fullSite.sources.ParseLoadedContentDocuments)
parses each UTF-8 document through `DocumentParsing.parseDocument`; malformed or
unclosed front matter returns `status: "malformed"` and is reported at the
source file path by
[DiagnoseMalformedFrontMatter](reaction:fullSite.sources.DiagnoseMalformedFrontMatter).

Each parsed document's complete layer list is written once, atomically:

- [DocumentLayerRow](view:fullSite.sources.DocumentLayerRow) yields the
  document's layer rows as alternatives. A default row exists for each
  `defaults[]` entry in `Configuring._items` (path `["defaults"]`) whose
  [rule match](computation:defaultRuleMatch) matches the file's path via
  [portable glob matching](computation:patternMatches). Its rank is the entry's
  declaration index and its values are its [default values](computation:defaultRuleValues).
  The front-matter row takes `DocumentParsing._document` attributes at the
  [front-matter rank](computation:frontMatterRank), which is `Number.MAX_SAFE_INTEGER`.
- [DocumentLayerSpecs](former:fullSite.sources.DocumentLayerSpecs) forms those
  rows as the layer list for one document.
- [SetDocumentLayers](reaction:fullSite.sources.SetDocumentLayers) submits that
  former directly as the `layers` input of a single `Layering.setLayers` call for
  the document, once `DocumentParsing.parseDocument` responds with `status: "parsed"`.

`setLayers` replaces the document's layers as one action, so no reader can see a
partial list. Every reaction that reads a document's layers (`Layering._value`
for route and excerpt selection, and `Layering._present` for completeness) is
triggered by that document's `Layering.setLayers` response, never by its parse
response. No Sources reaction is deferred. Root loads are ordinary steps that
follow Wave 2's last root inspection, so all Sources work from those loads drains
before the first frontier after that inspection, where
[Gate 2](reaction:fullSite.build.AdvanceFromSources) reads its results.

## Publication admission, routing, excerpts, and collections

[PublishedContentDocument](view:fullSite.sources.PublishedContentDocument)
enforces `build.publish` (default `true`): documents with `build.publish: false`
remain parsed and layered for inspection while staying out of routing, excerpts,
collections, and output. For each admitted document, route selection partitions
into three disjoint typed branches over `Layering._value(file, ["build", "route"])`:

1. **Explicit string `build.route`:** when `build.route` is present and
   [string-layer check](computation:isStringLayerValue) is true,
   [ClaimPublishedPageRoutes](reaction:fullSite.sources.ClaimPublishedPageRoutes)
   submits [string-layer extraction](computation:asStringLayerValue) directly to
   `Routing.claim` under [file route owner](computation:routeOwnerForFile).
2. **Explicit non-string `build.route`:** when `build.route` is present and
   [string-layer check](computation:isStringLayerValue) is false (e.g. number,
   boolean, null, sequence, or mapping), `ClaimPublishedPageRoutes` does not
   call `Routing.claim`; instead
   [DiagnoseUnclaimableContentRoutes](reaction:fullSite.sources.DiagnoseUnclaimableContentRoutes)
   reports `INVALID_ADDRESS` directly at the document's path.
3. **Omitted `build.route`:** when `build.route` is absent,
   `ClaimPublishedPageRoutes` computes [derived route](computation:deriveAddress)
   from the document's path and submits it to `Routing.claim` when nonempty (or
   [DiagnoseUnclaimableContentRoutes](reaction:fullSite.sources.DiagnoseUnclaimableContentRoutes)
   reports `INVALID_ADDRESS` when empty).

Branches 2 and 3 are selected by the document's `Layering.setLayers` response, so
[DiagnoseUnclaimableContentRoutes](reaction:fullSite.sources.DiagnoseUnclaimableContentRoutes)
is triggered only by that response. Invalid or colliding claims returned from
`Routing.claim` (`status: "invalid"` or `"taken"`) for authored `Filing("content")`
owners are a separate trigger, reported by
[DiagnoseContentRouteClaims](reaction:fullSite.sources.DiagnoseContentRouteClaims),
which translates any competing `holder` to display text through
[RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel) before adding a related
location in `Diagnosing`.

[AuthoredRoutedPage](view:fullSite.sources.AuthoredRoutedPage) pairs each
admitted content file with its claimed canonical route. Immediately upon a
successful content route claim, pre-Liquid excerpt selection reads
[excerpt separator](computation:excerptSeparator) and checks
[excerpt presence](computation:hasRawExcerpt):

- When the separator appears in the authored body before Liquid evaluation,
  [ConvertRoutedPageExcerpts](reaction:fullSite.sources.ConvertRoutedPageExcerpts)
  slices the raw prefix with [excerpt slicing](computation:selectRawExcerpt) and
  converts only that prefix in `Converting.convert` (`part: "excerpt"`) under
  the page's [selected profile](computation:selectPageProfile) when
  [selection is valid](computation:pageSelectionValid). Invalid selections
  (using [selection error code](computation:pageSelectionError) and
  [selection error detail](computation:pageSelectionErrorDetail)) and missing
  profiles are reported at the page's path by
  [DiagnoseExcerptSelections](reaction:fullSite.sources.DiagnoseExcerptSelections),
  triggered by the successful claim. Conversion failures, meaning
  `Converting.convert` responses with `status: "failed"`, are reported at the
  page's path by
  [DiagnoseExcerptConversionFailures](reaction:fullSite.sources.DiagnoseExcerptConversionFailures),
  triggered by that response. Once `"converted"`,
  [IndexExcerptedPagesInCatalogs](reaction:fullSite.sources.IndexExcerptedPagesInCatalogs)
  indexes the page in every declared `Cataloging` catalog using
  [PublicationCard](former:fullSite.sources.PublicationCard) (`data`, canonical
  unprefixed site-relative `url` directly from `Routing._address`, rendered
  `excerpt`, and `source.path`).
- When the separator is empty or absent from the body,
  [IndexUnexcerptedPagesInCatalogs](reaction:fullSite.sources.IndexUnexcerptedPagesInCatalogs)
  skips `Converting` and indexes the page directly in every declared catalog
  with `excerpt: null` and canonical unprefixed `url` in
  [PublicationCard](former:fullSite.sources.PublicationCard).

Malformed card projections returned as `status: "invalid"` from
`Cataloging.index` are reported by
[DiagnoseCatalogIndexFailures](reaction:fullSite.sources.DiagnoseCatalogIndexFailures).

## Public files

Because Wave 2 rejects any `public/` tree overlapping `content/`, `templates/`,
`settings`, or output before loading `Filing("public")`, unpublished documents
in `content/` can never leak through `public/`. When Wave 3 opens the manifest
via `Manifesting.open()`,
[StagePublicFilesOnManifestOpen](reaction:fullSite.sources.StagePublicFilesOnManifestOpen)
stages every regular file under `Filing("public")` byte-for-byte into
`Manifesting.intend` (without opening an attempt) under `(owner, claim)` derived
by [file route owner](computation:routeOwnerForFile) and
[primary artifact claim](computation:artifactClaimForOwner). Any contested or
invalid path returned by `Manifesting.intend` for a `Filing("public")` owner is
reported by
[DiagnosePublicManifestFailures](reaction:fullSite.sources.DiagnosePublicManifestFailures),
which translates competing producers through
[RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel) before recording related
locations in `Diagnosing`.

```computations
defaultRuleMatch(entry: Configuring.Value) : String
  Extracts the portable glob `match` string from one `defaults[]` item.

defaultRuleValues(entry: Configuring.Value) : Layering.Values
  Extracts the `values` mapping from one `defaults[]` item.

frontMatterRank() : Number
  Returns the highest layer rank (`Number.MAX_SAFE_INTEGER`) that front matter occupies above every default layer.

isStringLayerValue(value: Layering.Value) : Flag
  Reports whether a resolved Layering.Value is a well-formed string.

asStringLayerValue(value: Layering.Value) : String
  Extracts the string from a Layering.Value satisfying `isStringLayerValue`, returning empty text otherwise.

deriveAddress(path: String) : String
  Derives a canonical directory route from a content-root-relative path by stripping the final extension and trailing `index` segment, or returns empty text when non-derivable.

selectRawExcerpt(body: String, separator: String) : String
  Returns the exact authored prefix preceding the first case-sensitive occurrence of `separator`.
```
