# Deployment

Deployment owns the cross-concept policies for `deploy.requireNotFound`,
`deploy.nojekyll`, `Redirecting` route claims and static HTML pages,
`Paginating` slicing and layout rendering, Atom `feed` generation, and the
`sitemap.xml` document consumed before `Manifesting.seal()`.

Generated documents are produced by evaluating a fixed Liquid source in
`Templating`, with the entries formed by a former passed directly as the
evaluation context. No computation receives a former or a `many` read: a
computation only sees one row at a time, and the list-shaped XML is built by
the template's own loop.

## Markers, not-found check, and Atom feed

When Wave 3 opens the manifest via `Manifesting.open()`:

- [CheckRequiredNotFound](reaction:fullSite.deployment.CheckRequiredNotFound)
  verifies that when [deploy switch](computation:deployFlag) enables
  `requireNotFound`, `Routing._owner("/404.html")` exists and belongs to an
  authored content file; otherwise it reports `MISSING_NOT_FOUND` at `site.yaml`
  using `Configuring._location`.
- [EmitNojekyllMarker](reaction:fullSite.deployment.EmitNojekyllMarker) stages
  an empty `.nojekyll` file when [deploy switch](computation:deployFlag) enables
  `nojekyll`, intending it in `Manifesting.intend` (without an attempt) under
  `producer = routeOwnerForFile(configFile)` and
  `claim = artifactClaimForNode(nojekyllNode)` (via
  [file route owner](computation:routeOwnerForFile) and
  [node claim](computation:artifactClaimForNode)) so a `public/.nojekyll` file
  cannot satisfy the deployment claim gate.

A `deploy.feed` of literal `false` is the disabled feed. `Configuring` normalizes it to
omission, so [feed presence](computation:hasConfiguredFeed) is false and none of the
steps below runs. An enabled feed is checked and rendered in four steps, each a separate reaction:

- [ReportMissingFeedCollection](reaction:fullSite.deployment.ReportMissingFeedCollection)
  runs when [feed presence](computation:hasConfiguredFeed) is true and the named
  collection has no `Cataloging._named` row; it reports
  `FEED_COLLECTION_NOT_FOUND` at `site.yaml`.
- [ReportFeedOriginRequired](reaction:fullSite.deployment.ReportFeedOriginRequired)
  runs when a feed is configured and `site.origin` is absent; it reports
  `ORIGIN_REQUIRED` at `site.yaml`.
- [ReportInvalidFeedEntries](reaction:fullSite.deployment.ReportInvalidFeedEntries)
  runs once for each [invalid feed entry](view:fullSite.deployment.InvalidFeedEntry):
  a card whose canonical `url` is not claimed in `Routing._owner` or whose
  [`data.date`](computation:feedEntryUpdated) is not `YYYY-MM-DD` or offset-qualified
  RFC 3339. Each reports `INVALID_FEED_ENTRY` at the feed's `site.yaml` path.
- [RenderConfiguredFeed](reaction:fullSite.deployment.RenderConfiguredFeed) runs
  when the feed is configured, its collection exists, `site.origin` is present,
  and no invalid entry exists. It first resolves every absolute URL the template
  needs: the feed's own absolute `link`, from [AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl)
  of the feed's canonical route, which is [output path address](computation:outputPathAddress)
  of `feed.path` (via [feed field extraction](computation:feedField)), and each
  entry's absolute `url` inside [FeedRenderContext](former:fullSite.deployment.FeedRenderContext).
  Only then does it evaluate the [Atom feed source](computation:atomFeedSource)
  through `Templating.evaluateSource`, with [page subject](computation:pageSubjectForFile)
  of the `site.yaml` file as subject and `FeedRenderContext` as the context. The
  context supplies `title`, `subtitle`, `link`, the entries in `Cataloging`
  order (each with its absolute `url`, `title`, `updated`, and `summary`, which is
  the card's summary through [cardSummary](computation:cardSummary)), and
  `updated` as
  the newest entry's timestamp. The template emits the deterministic epoch
  `1970-01-01T00:00:00Z` when `updated` is blank, so output never reads the wall
  clock. The template only emits values it is given; it does no URL work. The feed title is
[textOr](computation:textOr) of the feed's configured `title`, falling back to the site's
`title`, then to `"Syncpress"`. The subtitle is `textOr` of the feed's `description`,
falling back to the site's `description`, then to empty text. Each configured value is
read with `whether(Configuring._value(...))`, so an omitted key arrives as a blank value
and falls through to the next choice. Text counts as configured even when it is empty,
so an empty feed `title` stays empty.
- [StageRenderedFeed](reaction:fullSite.deployment.StageRenderedFeed) intends the
  rendered output at `feed.path` in `Manifesting.intend` under
  `(routeOwnerForFile(configFile), artifactClaimForNode(feedNode))`.
  A `status: "failed"` evaluation is reported at `site.yaml` by
  [DiagnoseFeedRenderFailures](reaction:fullSite.deployment.DiagnoseFeedRenderFailures)
  using the response's own `code` and `message`.

## Redirects

When `Manifesting.open()` responds,
[ClaimRedirectRoutes](reaction:fullSite.deployment.ClaimRedirectRoutes) submits
every rule from `Redirecting._all()` to `Routing.claim` under
[redirect route owner](computation:routeOwnerForRedirect). Upon
`status: "claimed"`,
[EmitClaimedRedirects](reaction:fullSite.deployment.EmitClaimedRedirects)
checks `Redirecting`'s `targetKind`: for `"local"` targets it projects `to`
through [SiteUrl](view:fullSite.configuration.SiteUrl) for `<meta http-equiv="refresh">`
and [AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl) (falling back
to `SiteUrl` when `site.origin` is absent) for `<link rel="canonical">`; for
`"external"` targets it retains the HTTP(S) target verbatim. It renders
[redirect HTML](computation:redirectHtmlDocument) and stages it at
[output path](computation:addressOutputPath) in `Manifesting.intend` (without an
attempt) under `(owner, artifactClaimForOwner(owner))` (using
[primary artifact claim](computation:artifactClaimForOwner)).

## Pagination

[PaginationEntryMeta](view:fullSite.deployment.PaginationEntryMeta) resolves the
configured `collection`, `template`, and optional `title` for each declared
`Paginating.Series` from `Configuring._entries` using
[pagination field extraction](computation:paginationField). When
`Manifesting.open()` responds:

- [PaginateDeclaredSeries](reaction:fullSite.deployment.PaginateDeclaredSeries)
  collects ordered `Filing.File` items via
  [CatalogItemIds](former:fullSite.deployment.CatalogItemIds) (preserving
  `Cataloging._entries` order) and calls `Paginating.paginate` whenever both the
  collection and template exist.
- [DiagnoseMissingPaginationTargets](reaction:fullSite.deployment.DiagnoseMissingPaginationTargets)
  reports `PAGINATION_COLLECTION_NOT_FOUND` or `TEMPLATE_NOT_FOUND` at `site.yaml`
  (located via `Configuring._location`) when either target is absent.
- [ClaimPaginationRoutes](reaction:fullSite.deployment.ClaimPaginationRoutes)
  claims each numbered `Paginating.Page` route in `Routing.claim` under
  [pagination route owner](computation:routeOwnerForPage).
- [RenderPaginationBodies](reaction:fullSite.deployment.RenderPaginationBodies)
  evaluates the [default pagination body source](computation:paginationBodySource)
  in `Templating.evaluateSource` (`part: "pagination-body"`) under
  [page subject](computation:pageSubjectForPage), with
  [PaginationItems](former:fullSite.deployment.PaginationItems) as the context. It
  renders the `<ul class="syncpress-pagination-items">` list of the page slice's
  canonical unprefixed card `url`s and titles, HTML-escaped by the template.
- [RenderClaimedPaginationPages](reaction:fullSite.deployment.RenderClaimedPaginationPages)
  evaluates each claimed page's layout template in `Templating.evaluateTemplate`
  (`part: "layout"`) under [page subject](computation:pageSubjectForPage) once
  its body output arrives. Its context is
  [PaginationRenderContext](former:fullSite.deployment.PaginationRenderContext),
  which takes the body output as a former input and forms `page.content` from it,
  plus `site`, `collections`, `page` with canonical unprefixed site-relative `url`
  taken directly from `Paginating.Page.address` (never prefixed with
  `site.basePath`), optional absolute `canonicalUrl` including `site.basePath` via
  [AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl), the
  [synthetic source path](computation:paginationSourcePath), `data`, and
  `pagination` with `collection`, `current`, `pages`, `items` carrying canonical
  unprefixed card `url`s, and optional canonical unprefixed `previous` and `next`
  routes. Trusted paths come from [trusted layout paths](computation:trustedLayoutPaths).
- `Rendering.md`'s [RenderedLayoutsScan](reaction:fullSite.rendering.RenderedLayoutsScan)
  and `Assets.md`'s layout reference reactions scan and rebase every pagination
  layout. Upon layout scan completion,
  [SettledPaginationLayoutsStageOutput](reaction:fullSite.deployment.SettledPaginationLayoutsStageOutput)
  and
  [ResolvedPaginationLayoutsStageOutput](reaction:fullSite.deployment.ResolvedPaginationLayoutsStageOutput)
  stage the final HTML at [output path](computation:addressOutputPath) in
  `Manifesting.intend` (without an attempt) under
  `(owner, artifactClaimForOwner(owner))`.

## Sitemap projection and deployment diagnostics

[RedirectRouteOwner](view:fullSite.deployment.RedirectRouteOwner) identifies
`Routing` owners backed by `Redirecting` rules so
[SitemapPage](view:fullSite.deployment.SitemapPage) selects every non-redirect
route in `Routing._claims()` except `/404.html` projected via
[AbsoluteSiteUrl](view:fullSite.configuration.AbsoluteSiteUrl).
[SitemapUrls](former:fullSite.deployment.SitemapUrls) preserves `Routing._claims`
deterministic order. When Wave 4 of `/site/build` or `/site/inspect` runs with
`sitemap` enabled, [RenderSitemap](reaction:fullSite.deployment.RenderSitemap)
evaluates [sitemap source](computation:sitemapXmlSource) in `Templating.evaluateSource`
(`part: "sitemap"`, subject [page subject](computation:pageSubjectForFile) of
`configFile`) with the context `{ urls: SitemapUrls }`. `Build.md`'s
`SealManifest` seals on that evaluation's response whatever its status.
[StageSitemap](reaction:fullSite.deployment.StageSitemap) intends the rendered
output at `(routeOwnerForFile(configFile), artifactClaimForNode(sitemapNode))`
only when [origin presence](computation:hasSiteOrigin) holds and the evaluation
rendered. A missing or failed sitemap leaves its claim absent, and the publication
gate reports it.

Ownership of deployment diagnostics is scoped strictly through authoritative
concept queries so deployment failure reactions never overlap authored-page or
`public/` failure reactions:

- [DeploymentRouteOwner](view:fullSite.deployment.DeploymentRouteOwner) matches
  an owner-only `RouteOwner` to its originating `(kind, key)` when `owner` is a
  `Redirecting.Redirect` (`"redirect"`, `from`) or a `Paginating.Page`
  (`"pagination"`, series `name`).
- [DeploymentArtifactClaim](view:fullSite.deployment.DeploymentArtifactClaim)
  matches a `(producer, claim)` pair to its originating `(kind, key)` when
  either `producer` belongs to `DeploymentRouteOwner` with its primary claim
  `artifactClaimForOwner(producer)` (`"redirect"`, `from`; or `"pagination"`,
  series `name`), or `producer = routeOwnerForFile(configFile)` paired with
  `claim = artifactClaimForNode(node)` for `["deploy", "nojekyll"]`
  (`"nojekyll"`, `""`), `["deploy", "feed"]` (`"feed"`, `""`), or
  `["deploy", "sitemap"]` (`"sitemap"`, `""`).
- [DeploymentPageSubject](view:fullSite.deployment.DeploymentPageSubject)
  matches a `PageSubject` to its originating `Paginating.Page` (`"pagination"`,
  series `name`).

Each deployment action's failure is diagnosed by its own typed reaction, binding
that action's response fields directly. Each maps `(kind, key)` to exact
`site.yaml` coordinates via [deployment YAML path](computation:deploymentFailureYamlPath)
and `Configuring._location`:

- [DiagnoseDeploymentRouteClaims](reaction:fullSite.deployment.DiagnoseDeploymentRouteClaims)
  matches `Routing.claim` responses with `status: "taken"` or `"invalid"` whose
  `owner` is in `DeploymentRouteOwner`, and translates a competing `holder` into
  a related location through [RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel).
- [DiagnoseDeploymentArtifactIntents](reaction:fullSite.deployment.DiagnoseDeploymentArtifactIntents)
  matches `Manifesting.intend` responses with `status: "contested"` or `"invalid"`
  whose `(producer, claim)` is in `DeploymentArtifactClaim`, translating
  competing producers through `RouteOwnerLabel`.
- [DiagnosePaginationBodyFailures](reaction:fullSite.deployment.DiagnosePaginationBodyFailures)
  matches `Templating.evaluateSource` responses with `status: "failed"` for
  `part: "pagination-body"` and `subject` in `DeploymentPageSubject`, reporting
  the response's `code`, `message`, and `source`, `line`, `column`.
- [DiagnosePaginationLayoutFailures](reaction:fullSite.deployment.DiagnosePaginationLayoutFailures)
  matches `Templating.evaluateTemplate` responses with `status: "failed"` for
  `part: "layout"` and `subject` in `DeploymentPageSubject`, reporting the same
  response fields at the failing template coordinates.
- [DiagnoseSitemapRenderFailures](reaction:fullSite.deployment.DiagnoseSitemapRenderFailures)
  matches `Templating.evaluateSource` responses with `status: "failed"` for
  `part: "sitemap"`, reporting the response fields at `site.yaml`.

```computations
redirectHtmlDocument(target: String, canonical: String) : String
  Renders the deterministic static HTML redirect document with `<meta http-equiv="refresh">` and `<link rel="canonical">`.

cardAddress(card: Values) : String
  Returns one catalog card's canonical unprefixed site-relative `url`, or empty text when the card has none.

cardTitle(card: Values) : String
  Returns one catalog card's `data.title` when it is well-formed text, even if empty, and otherwise `"Untitled page"`.

feedEntryUpdated(card: Values) : String
  Normalizes one card's `data.date` to a UTC RFC 3339 `<updated>` timestamp (`YYYY-MM-DD` becomes `YYYY-MM-DDT00:00:00Z`; offset-qualified RFC 3339 is kept), or returns empty text when the date is neither form.

atomFeedSource() : String
  Returns the fixed Atom 1.0 Liquid source for the feed document. The output is the line `<?xml version="1.0" encoding="UTF-8"?>`, a newline, and one `feed` element in the Atom namespace with no whitespace between elements. Its children, in order, are `id` (the supplied `link`), `title`, `subtitle` only when the supplied `subtitle` is nonempty, `updated` (the supplied `updated`, or `1970-01-01T00:00:00Z` when blank), and `link` with `href` (the supplied `link`). Then, for each entry in `entries` order, an `entry` element holds `id` (the supplied absolute `url`), `title`, `link` with `href` (the same URL), `updated`, and `summary type="html"` only when `summary` is nonempty. Each text value is HTML-escaped and first has characters that XML 1.0 forbids replaced with U+FFFD, so excerpt markup appears as escaped text. The output ends with a newline. Its bytes match the example's reference feed.

cardSummary(card: Values) : String
  Returns one catalog card's rendered `excerpt` when it is well-formed text, even if empty; otherwise the card's `data.description` when that is text; otherwise empty text. An empty result omits the `summary` element.

textOr(value: Configuring.Value, otherwise: String) : String
  Returns `value` when it is well-formed text, even if empty, and otherwise `otherwise`. A configured value that is absent arrives as `null`.

paginationBodySource() : String
  Returns the fixed Liquid source for the default pagination body: one `<ul class="syncpress-pagination-items">` list iterating `items` in order, with each item's canonical unprefixed `url` and escaped title.

deploymentFailureYamlPath(kind: String, key: String) : Configuring.Keys
  Maps a deployment artifact kind (`"redirect"`, `"pagination"`, `"nojekyll"`, `"feed"`, or `"sitemap"`) and its originating key (`from`, series `name`, or `""`) to the exact `site.yaml` path for `Configuring._location` lookup.
```
