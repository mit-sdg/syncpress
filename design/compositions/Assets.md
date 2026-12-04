# Assets

Assets governs HTML reference resolution for both body and layout scans, local
asset copying, responsive raster image transcoding and `<picture>` assembly,
`site.basePath` rebasing, and post-seal verification of site-absolute references
against the complete route and output manifest.

## Body links, local assets, and warnings

For every authored page body scan (`part: "body"`, keyed by
[page subject](computation:pageSubjectForFile)), every scanned reference across
all 15 `Referencing` roles enters one exact, mutually exclusive branch:

- [HoldNonlocalBodyReferences](reaction:fullSite.assets.HoldNonlocalBodyReferences)
  matches `targetKind` `"absolute"`, `"external"`, or `"fragment"` (via
  [target classification](computation:targetKind)) and resolves the reference
  unchanged via `Referencing.resolve`.
- [RelativeBodyReference](view:fullSite.assets.RelativeBodyReference) selects
  all `"relative"` references and checks `Filing._resolution(pageFile, raw)`:
  - `"outside"` (`OUTSIDE_LOCAL_REFERENCE`) and `"invalid"`
    (`INVALID_LOCAL_REFERENCE`) enter
    [DiagnoseInvalidBodyReferences](reaction:fullSite.assets.DiagnoseInvalidBodyReferences).
  - `"missing"` files and `"found"` unpublished parsed documents (in
    `DocumentParsing._document` with no `Routing._address`) enter
    [WarnAndProjectMissingBodyReferences](reaction:fullSite.assets.WarnAndProjectMissingBodyReferences)
    when [prospective local address](computation:prospectiveLocalReferenceAddress)
    is nonempty—emitting one deduplicated `MISSING_OUTPUT_REFERENCE` warning
    keyed on [reference path](computation:absoluteReferencePath) in `Diagnosing`
    (so repeated relative and site-absolute spellings of one missing target
    deduplicate without blocking publication) and resolving the reference to
    that prospective URL—or enter `DiagnoseInvalidBodyReferences` when
    unprojectable.
  - [ResolvedLocalBodyReference](view:fullSite.assets.ResolvedLocalBodyReference)
    resolves `"found"` targets in `Filing("content")`. Targets with a route in
    `Routing._address` enter
    [RetargetRoutedBodyLinks](reaction:fullSite.assets.RetargetRoutedBodyLinks),
    rewriting via [reference retargeting](computation:retargetReference) (or
    entering `DiagnoseInvalidBodyReferences` when unretargetable).
  - [UnroutedContentBodyAsset](view:fullSite.assets.UnroutedContentBodyAsset)
    selects every `"found"` target that is neither routed nor a parsed document
    and partitions strictly by `Referencing` **`role`** (never by `kind`):
    - [RasterBodyAssetReference](view:fullSite.assets.RasterBodyAssetReference)
      selects **only** primary `img[src]` (`role: "image"`) whose filename
      matches the raster extension glob (`**/*.{avif,gif,jpeg,jpg,png,webp}` via
      [glob matching](computation:patternMatches)), entering the responsive
      raster pipeline below (or `DiagnoseInvalidBodyReferences` if
      `retargetReference(outputPathAddress(targetPath), raw)` is empty).
    - [CopyableBodyAsset](view:fullSite.assets.CopyableBodyAsset) is the exact
      logical complement: every `UnroutedContentBodyAsset` where either
      `role != "image"` (explicitly covering all 14 other scanned roles—
      including `image-candidate` (`img[srcset]`), `source-candidate`
      (`source[srcset]`), `input-image` (`input[type=image][src]`), `poster`
      (`video[poster]`), `media-source`, `hyperlink`, `download`, `base`,
      `link-resource`, `media`, `script`, `frame`, `embedded-resource`, and
      `track`—even for raster filenames) or `role == "image"` with a non-raster
      filename (such as SVG).

- [StageCopyableBodyAssets](reaction:fullSite.assets.StageCopyableBodyAssets)
  stages each retargetable `CopyableBodyAsset` at its content-root-relative path
  inside the referencing page's open `Manifesting` attempt (`producer` =
  [file route owner](computation:routeOwnerForFile) of the referencing page and
  `attempt` from `Manifesting._openFor`, with `claim` =
  [primary artifact claim](computation:artifactClaimForOwner) of the asset's
  [file route owner](computation:routeOwnerForFile)), ensuring that page commit
  atomically commits the asset, page abort discards it, and multiple pages
  referencing identical asset bytes coexist cleanly. Only when
  `Manifesting.intend` returns `status: "staged"` (ignoring `"attempt-closed"`
  for an already-aborted page attempt) does
  [AnswerCopiedBodyAssets](reaction:fullSite.assets.AnswerCopiedBodyAssets)
  rewrite the reference using [output path address](computation:outputPathAddress)
  and [reference retargeting](computation:retargetReference).
- [DiagnoseInvalidBodyReferences](reaction:fullSite.assets.DiagnoseInvalidBodyReferences)
  handles every invalid body reference branch that the scan's views select—
  `"outside"`, `"invalid"`, and unretargetable routed/copyable/missing/raster
  references—diagnosing an error at the page's path and calling
  `Manifesting.abortAttempt` using `Manifesting._latestAttempt(pageOwner)`.
- [DiagnoseInvalidBodyResolutions](reaction:fullSite.assets.DiagnoseInvalidBodyResolutions)
  matches `Referencing.resolve` responses with `status: "invalid"`
  (`UNREPRESENTABLE_ADDRESS` or `OVERLAPPING_MARKUP`) on `part: "body"`, reports
  the response's `code` and `detail` at the page's path, and calls
  `Manifesting.abortAttempt` the same way. Later failures on the same page still
  report their diagnostics and receive `status: "already-closed"` without
  interrupting delivery.

## Responsive raster images and staging-before-`<picture>` obligation

To uphold the image-staging-before-`<picture>` obligation—ensuring no page body
completes or renders its layout until every fallback and derived rendition
referenced by `<picture>` is staged in `Manifesting`—raster references flow
through five strict causal stages, keyed back to their page and original through
[ResponsiveBodyImageEmbedding](view:fullSite.assets.ResponsiveBodyImageEmbedding):

1. [IngestRasterBodyImages](reaction:fullSite.assets.IngestRasterBodyImages)
   validates raster bytes and reads EXIF-oriented dimensions and animation facts
   via `Transcoding.ingest`.
2. [GenerateRasterRenditions](reaction:fullSite.assets.GenerateRasterRenditions)
   generates all configured width/format offers and the exact original fallback
   via `Transcoding.generateRenditions`.
3. [StageRasterFallbacks](reaction:fullSite.assets.StageRasterFallbacks) stages
   the exact original fallback (`fallback: true`) at its content-root-relative
   path inside the referencing page's open `Manifesting` attempt (`producer` =
   the page's [file route owner](computation:routeOwnerForFile), `claim` =
   [primary artifact claim](computation:artifactClaimForOwner) of the image
   asset's route owner, and active `attempt`). Only when that fallback intent
   returns `status: "staged"` (ignoring `"attempt-closed"`) does
   [DeclareRasterEmbeddings](reaction:fullSite.assets.DeclareRasterEmbeddings)
   declare the `Embedding` with expected derived offer count and fallback URL
   projected via [output path address](computation:outputPathAddress) and
   [reference retargeting](computation:retargetReference) (retaining any safe
   query or fragment suffix).
4. When `Embedding.declare` returns `status: "declared"` with
   `completed: false`,
   [StageRasterRenditions](reaction:fullSite.assets.StageRasterRenditions)
   stages each derived rendition (`fallback: false`) inside the referencing
   page's open `Manifesting` attempt (`producer` = the page's route owner,
   `claim` = [rendition claim](computation:artifactClaimForRendition), and
   active `attempt`) under `paths.assets` (extracted via
   [configured path](computation:configuredPath)) using
   [path joining](computation:joinPath). Only when each rendition's
   `Manifesting.intend` returns `status: "staged"` (ignoring `"attempt-closed"`)
   does [ProvideRasterOffers](reaction:fullSite.assets.ProvideRasterOffers)
   submit its [site-absolute address](computation:outputPathAddress) to
   `Embedding.provideCandidate`.
5. [AnswerDeclaredEmbeddings](reaction:fullSite.assets.AnswerDeclaredEmbeddings)
   (when `expects: 0` completes on declaration) and
   [AnswerProvidedEmbeddings](reaction:fullSite.assets.AnswerProvidedEmbeddings)
   (when the final staged offer completes the embedding) pass the completed
   `<picture>` markup from `Embedding._markup` into `Referencing.resolve`
   (`form: "markup"`).

Each image pipeline action has one failure status, so each gets its own typed
reaction that binds that action's response `code` and `detail`. Every reaction
finds the page through [ResponsiveBodyImageEmbedding](view:fullSite.assets.ResponsiveBodyImageEmbedding)
for the failing image, reports the bound `code` and `detail` at the page's path
in `Diagnosing`, and calls `Manifesting.abortAttempt` on
`Manifesting._latestAttempt(pageOwner)` (repeated aborts return `"already-closed"`
without refusing):

- [DiagnoseRasterIngestFailures](reaction:fullSite.assets.DiagnoseRasterIngestFailures)
  matches `Transcoding.ingest` responses with `status: "invalid"`.
- [DiagnoseRasterRenditionFailures](reaction:fullSite.assets.DiagnoseRasterRenditionFailures)
  matches `Transcoding.generateRenditions` responses with `status: "failed"`.
- [DiagnoseEmbeddingDeclarationFailures](reaction:fullSite.assets.DiagnoseEmbeddingDeclarationFailures)
  matches `Embedding.declare` responses with `status: "invalid"`.
- [DiagnoseEmbeddingOfferFailures](reaction:fullSite.assets.DiagnoseEmbeddingOfferFailures)
  matches `Embedding.provideCandidate` responses with `status: "invalid"`.

## Layout references and post-seal site-absolute verification

Both authored page layouts and pagination layouts share `part: "layout"` scans.
Every scanned site-absolute reference (`targetKind(raw) == "absolute"`) in a
body or layout is in **canonical, unprefixed site-relative route space** (both
`page.url` and collection card `url`, `pagination.previous`/`next`, rewritten
body links/assets/images, and author-written layout references are canonical
unprefixed routes; a reference that happens to begin with `site.basePath`, such
as canonical route `/docs/post/` under `basePath: /docs/`, is treated as that
canonical route without ever stripping a leading base path):

- [HoldNonlocalLayoutReferences](reaction:fullSite.assets.HoldNonlocalLayoutReferences)
  answers `external` and `fragment` layout references unchanged.
- [RebaseAbsoluteLayoutReferences](reaction:fullSite.assets.RebaseAbsoluteLayoutReferences)
  applies `site.basePath` unconditionally once to every canonical `absolute`
  layout reference through [SiteUrl](view:fullSite.configuration.SiteUrl).
- [DiagnoseLayoutReferenceErrors](reaction:fullSite.assets.DiagnoseLayoutReferenceErrors)
  diagnoses the `relative` layout references (`RELATIVE_LAYOUT_REFERENCE`) and
  unprojectable `absolute` layout references (`INVALID_LOCAL_REFERENCE`) that the
  layout scan's views select, attributing authored page errors to the page's path
  (calling `Manifesting.abortAttempt` on its attempt) and pagination page errors to
  `site.yaml`.
- [DiagnoseLayoutResolutionErrors](reaction:fullSite.assets.DiagnoseLayoutResolutionErrors)
  matches `Referencing.resolve` responses with `status: "invalid"` on
  `part: "layout"`, reports the response's `code` and `detail`, and attributes
  them the same way.

Once Wave 3 settles, `sitemap.xml` (when enabled) is intended, and
`Manifesting.seal()` closes the manifest, Wave 4 runs post-seal verification
directly against each finished `"layout"` scan's **pre-rebase canonical scanned
`raw` target** (`Referencing._finished` + `Referencing._references`), never
stripping `site.basePath` from `raw` or `answer`:

- [FinalLayoutAbsoluteReference](view:fullSite.assets.FinalLayoutAbsoluteReference)
  collects every pre-rebase canonical `raw` reference with
  `targetKind(raw) == "absolute"` across all finished `"layout"` scans
  (authored pages and pagination pages).
- [MissingAbsoluteReference](view:fullSite.assets.MissingAbsoluteReference)
  identifies every distinct [reference path](computation:absoluteReferencePath)
  of those canonical `raw` targets matching neither a claimed route in
  `Routing._owner` via
  [canonical route extraction](computation:absoluteReferenceAddress) nor a
  committed file in `Manifesting._intent` via
  [output path extraction](computation:absoluteReferenceOutputPath).
- Triggered by `Manifesting.seal()`,
  [DiagnoseMissingAbsoluteReferences](reaction:fullSite.assets.DiagnoseMissingAbsoluteReferences)
  reports one deduplicated `MISSING_OUTPUT_REFERENCE` warning per missing target
  path (`source: missingPath`) in `Diagnosing` without blocking publication.
- [UnrecordedMissingAbsoluteReference](view:fullSite.assets.UnrecordedMissingAbsoluteReference)
  selects any `missingPath` in `MissingAbsoluteReference` for which
  `Diagnosing._for(missingPath)` has no `severity: "warning"`,
  `code: "MISSING_OUTPUT_REFERENCE"` row, giving `Build.md`'s
  `PublicationGateReady` a queryable positive closure proving that every
  required post-seal warning was recorded before publication succeeds.

```computations
targetKind(target: String) : String
  Classifies an HTML reference or target string as `"relative"`, `"absolute"`, `"external"`, or `"fragment"`.

joinPath(prefix: String, name: String) : String
  Joins a canonical directory prefix and a canonical filename segment with `/`, returning `name` when `prefix` is empty.

retargetReference(replacement: String, original: String) : String
  Combines a canonical replacement address with any safe query string and fragment suffix from a relative original reference, or returns empty text when unsafe.

prospectiveLocalReferenceAddress(sourcePath: String, target: String) : String
  Projects a missing or unpublished content-relative reference from `sourcePath` to the canonical site-relative URL it would have had if published, or returns empty text when invalid.

absoluteReferencePath(target: String) : String
  Strips any query string and fragment from a canonical site-absolute reference, returning its path portion or empty text.

absoluteReferenceAddress(target: String) : String
  Returns the canonical routed address named by a site-absolute reference, or empty text when noncanonical.

absoluteReferenceOutputPath(target: String) : String
  Returns the exact canonical output file path named by a site-absolute reference (including explicit `index.html` paths), or empty text when noncanonical.

```
