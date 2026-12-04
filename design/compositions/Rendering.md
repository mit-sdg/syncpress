# Rendering

Rendering orchestrates the authored page pipeline during Wave 3—from opening a
page's `Manifesting` attempt through body Liquid filling, body markup
conversion, body reference settlement, layout Liquid rendering, layout reference
scanning (shared with pagination layouts), atomic output commit, and guaranteed
non-refusing attempt cleanup on any page failure.

## Page attempt opening and body pipeline

When `Manifesting.open()` responds,
[OpenManifestBeginsPageAttempts](reaction:fullSite.rendering.OpenManifestBeginsPageAttempts)
opens one producer attempt in `Manifesting.beginAttempt` under
[file route owner](computation:routeOwnerForFile) for every
[AuthoredRoutedPage](view:fullSite.sources.AuthoredRoutedPage).
[PageRenderingSelection](view:fullSite.rendering.PageRenderingSelection) resolves
each page's [markup profile](computation:selectPageProfile) and
[layout template](computation:selectPageTemplate) whenever
[page selection is valid](computation:pageSelectionValid); otherwise
[InvalidPageSelection](view:fullSite.rendering.InvalidPageSelection) surfaces
[error code](computation:pageSelectionError) and
[error detail](computation:pageSelectionErrorDetail).

- When selection is valid,
  [BegunPageAttemptsFillBodies](reaction:fullSite.rendering.BegunPageAttemptsFillBodies)
  evaluates the authored body in `Templating.evaluateSource` (`part: "body"`,
  supplying the file path as `sourceName` and `DocumentParsing`'s `bodyLine` as
  `sourceLine`) using [page subject](computation:pageSubjectForFile),
  [PageBodyRenderContext](former:fullSite.rendering.PageBodyRenderContext)
  (forming `site`, `collections` from `Cataloging._record()`, and `page` with
  `data`, canonical unprefixed site-relative `url` directly from
  `Routing._address`—never prefixed with `site.basePath`—optional absolute
  `canonicalUrl` including `site.basePath` via
  [AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl), and
  `source.path`), and [trusted body paths](computation:trustedBodyPaths)
  (allowing rendered collection excerpts while escaping all other author values).
- When selection is invalid,
  [InvalidPageSelectionsDiagnoseAndAbort](reaction:fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort)
  reports the diagnostic at the page's path and calls `Manifesting.abortAttempt`
  on its attempt.

Once body Liquid succeeds,
[FilledBodiesConvert](reaction:fullSite.rendering.FilledBodiesConvert) converts
the filled body through `Converting.convert` (`part: "body"`) using the selected
profile; if that profile is undefined,
[MissingBodyProfilesDiagnoseAndAbort](reaction:fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort)
reports `PROFILE_NOT_FOUND` and aborts the page's attempt. Once body conversion
succeeds,
[ConvertedBodiesScan](reaction:fullSite.rendering.ConvertedBodiesScan) scans the
converted HTML in `Referencing.scan` (`part: "body"`), handing body link,
asset, and responsive image resolution to `Assets.md`.

## Layout rendering, scanning, and atomic commit

A page's body scan settles either immediately on a reference-free
`Referencing.scan` (`completed: true`) or upon the final `Referencing.resolve`
(`status: "resolved"`, `completed: true`).
[SettledBodyScansRenderLayouts](reaction:fullSite.rendering.SettledBodyScansRenderLayouts)
and
[ResolvedBodyScansRenderLayouts](reaction:fullSite.rendering.ResolvedBodyScansRenderLayouts)
both require an open attempt in `Manifesting._openFor` and evaluate the selected
layout template in `Templating.evaluateTemplate` (`part: "layout"`) using
[PageLayoutRenderContext](former:fullSite.rendering.PageLayoutRenderContext)
(which extends the page context with completed `page.content` from
`Referencing._finished`) and
[trusted layout paths](computation:trustedLayoutPaths). If the selected layout
name has no `Templating._template`,
[MissingBodyScansLayoutsDiagnoseAndAbort](reaction:fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort)
and
[MissingResolvedLayoutsDiagnoseAndAbort](reaction:fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort)
report `TEMPLATE_NOT_FOUND` and abort the page's attempt.

When any layout evaluation succeeds—whether for an authored `Filing.File` or a
`Paginating.Page`—[RenderedLayoutsScan](reaction:fullSite.rendering.RenderedLayoutsScan)
scans the rendered HTML in `Referencing.scan` (`part: "layout"`), where every
scanned site-absolute reference is in canonical unprefixed route space so
`Assets.md` applies `site.basePath` unconditionally once and rejects relative
layout references.

Once an authored page's layout scan completes while its attempt remains open in
`Manifesting._openFor`,
[SettledLayoutScansStagePages](reaction:fullSite.rendering.SettledLayoutScansStagePages)
and
[ResolvedLayoutScansStagePages](reaction:fullSite.rendering.ResolvedLayoutScansStagePages)
stage the final HTML at [output path](computation:addressOutputPath) via
`Manifesting.intend` under `(owner, claim)` from
[file route owner](computation:routeOwnerForFile) and
[primary artifact claim](computation:artifactClaimForOwner) carrying that
attempt number. Only when that `Manifesting.intend` returns `status: "staged"`
(ignoring `"attempt-closed"` if a concurrent failure aborted the attempt) does
[StagedPageHtmlCommitsAttempt](reaction:fullSite.rendering.StagedPageHtmlCommitsAttempt)
call `Manifesting.commitAttempt`, atomically committing the page HTML together
with all local assets and image renditions staged during its body pass (or
returning `"attempt-closed"` without refusing if an abort beat the commit).

## Obligation: page failure attempt cleanup

Every authored-page failure reaction across `Rendering.md` and `Assets.md`
(including failures whose diagnostic source names a partial template rather than
the content file) is jointly authorized to record its error in `Diagnosing` and
close the page's active `Manifesting` attempt by reading
`Manifesting._latestAttempt(pageOwner)` (matching both `OPEN` and already
`ABORTED` attempts so later failures on the same page still report their
independent diagnostics) and calling
`Manifesting.abortAttempt(pageOwner, attempt)` before Wave 3 settles. Because
`Manifesting` implements idempotent non-refusing closure for the exact failed
attempt:

- The first failure's `abortAttempt(pageOwner, attempt)` transitions the attempt
  from `OPEN` to `ABORTED` (`status: "aborted"`) and immediately discards all
  staged intents for that page, releasing competing asset reservations and
  keeping uncommitted outputs hidden from `/site/inspect`.
- Any concurrent or subsequent failure on the same page calling
  `abortAttempt(pageOwner, attempt)` for that exact failed attempt receives
  `status: "already-closed"` (`discarded: 0`) in `returned` posture rather than
  refusing, so independent diagnostics on one page accumulate cleanly without
  triggering `DeliveryArbitration.interrupt`.
- Any previously qualified late `Manifesting.intend(..., attempt)` or
  `Manifesting.commitAttempt(pageOwner, attempt)` carrying that exact aborted
  attempt receives `status: "attempt-closed"` in `returned` posture without
  staging, committing, refusing, interrupting delivery, or emitting spurious
  manifest diagnostics.

Rendering owns these four authored-page failure reactions (matching only authored
`Filing("content")` owners and subjects, disjoint from `public/` and
`Deployment.md`):

- [DiagnoseAndAbortBodyTemplateFailures](reaction:fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures)
  and
  [DiagnoseAndAbortLayoutTemplateFailures](reaction:fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures)
  handle `status: "failed"` from `Templating.evaluateSource` and
  `Templating.evaluateTemplate` for authored pages, falling back to the page's
  path via [diagnostic source fallback](computation:fallbackDiagnosticSource)
  when no template source is reported, diagnosing with exact line/column, and
  aborting the page's attempt.
- [DiagnoseAndAbortBodyConversionFailures](reaction:fullSite.rendering.DiagnoseAndAbortBodyConversionFailures)
  handles `status: "failed"` from `Converting.convert` (`part: "body"`),
  diagnosing at the page path and aborting the page's attempt.
- [DiagnoseAndAbortPageManifestFailures](reaction:fullSite.rendering.DiagnoseAndAbortPageManifestFailures)
  handles `status: "contested"` or `"invalid"` (explicitly ignoring
  `"attempt-closed"`) from `Manifesting.intend` on any authored page's attempt
  (page HTML, copied asset, or image rendition), reporting the diagnostic at the
  page path, relating competing producers via
  [RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel) when contested, and
  aborting the page's attempt.

```computations
selectPageTemplate(data: Layering.Values) : String
  Returns the effective layout template name (`build.template` or `"page.html"`).

fallbackDiagnosticSource(reported: String, fallback: String) : String
  Returns `reported` when nonempty well-formed text and `fallback` otherwise.

trustedBodyPaths() : Templating.Paths
  Returns the trusted wildcard capability `[{ wildcard: ["collections", "*", "*", "excerpt"] }]` granted to body evaluation.
```
