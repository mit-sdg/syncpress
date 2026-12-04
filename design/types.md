# Syncpress application types and instances

Syncpress selects one instance of each of its 22 concepts, binds every
`external` identity parameter to its authoritative peer or application identity
type, and declares the pure derivations shared across composition documents.

```types
concrete RouteOwner
  Stable application identity for any entity that claims a canonical route or produces output artifacts: an authored, public, or configuration `Filing.File`, a `Redirecting.Redirect`, or a `Paginating.Page`.

concrete PageSubject
  Stable application identity for any page subject undergoing Liquid evaluation or HTML reference scanning: an authored `Filing.File` or a generated `Paginating.Page`.

concrete ArtifactClaim
  Stable application identity for any specific output artifact claim inside `Manifesting`: a `RouteOwner`, a `Transcoding.Rendition`, or a `Configuring.Node` (such as `deploy.nojekyll`, `deploy.feed`, or `deploy.sitemap`).
```

```instances
instantiate Cataloging with
  Item is Filing.File
instantiate Commanding
instantiate Configuring with
  Subject is Filing.File
instantiate Converting with
  Subject is Filing.File
instantiate DeliveryArbitration
instantiate Diagnosing
instantiate DocumentParsing with
  Subject is Filing.File
instantiate Embedding with
  Subject is Referencing.Reference
instantiate Filing
instantiate Holding
instantiate Installing
instantiate Layering with
  Subject is Filing.File
instantiate Locating
instantiate Manifesting with
  Producer is RouteOwner
  Claim is ArtifactClaim
instantiate Paginating with
  Item is Filing.File
instantiate Redirecting
instantiate Referencing with
  Subject is PageSubject
instantiate Routing with
  Owner is RouteOwner
instantiate Serving
instantiate Templating with
  Subject is PageSubject
instantiate Transcoding with
  Subject is Filing.File
instantiate Watching
```

```computations
routeOwnerForFile(file: Filing.File) : RouteOwner
  Lifts a Filing.File identity into the application RouteOwner identity space without collisions across peer kinds.

routeOwnerForRedirect(redirect: Redirecting.Redirect) : RouteOwner
  Lifts a Redirecting.Redirect identity into the application RouteOwner identity space.

routeOwnerForPage(page: Paginating.Page) : RouteOwner
  Lifts a Paginating.Page identity into the application RouteOwner identity space.

pageSubjectForFile(file: Filing.File) : PageSubject
  Lifts an authored Filing.File identity into the application PageSubject identity space.

pageSubjectForPage(page: Paginating.Page) : PageSubject
  Lifts a generated Paginating.Page identity into the application PageSubject identity space.

artifactClaimForOwner(owner: RouteOwner) : ArtifactClaim
  Lifts a RouteOwner identity into its primary Manifesting ArtifactClaim identity.

artifactClaimForRendition(rendition: Transcoding.Rendition) : ArtifactClaim
  Lifts a Transcoding.Rendition identity into a Manifesting ArtifactClaim identity.

artifactClaimForNode(node: Configuring.Node) : ArtifactClaim
  Lifts a Configuring.Node identity (such as deploy.nojekyll, deploy.feed, or deploy.sitemap) into a Manifesting ArtifactClaim identity.

syncpressConfigSchema() : Configuring.Schema
  Returns Syncpress's declarative structural schema for `site.yaml` (allowed top-level, `paths`, and `deploy` keys, defaults, portable paths, `site.basePath`, `site.origin`, an `open` `site` mapping whose other keys (such as `title` and `description`) hold any configured value, schema defaults (`deploy.feed.path` is `feed.xml`; each `deploy.pagination` entry's `template` is `page.html`; an explicit empty string remains an error), `defaults[]` globs/mappings, `deploy` switches and a `disableable` `deploy.feed` mapping (a literal `false` disables the feed exactly like an omitted key), and the cross-field requirement that `deploy.sitemap: true` requires `site.origin`).

trustedLayoutPaths() : Templating.Paths
  Returns the trusted capabilities `[["page", "content"], { wildcard: ["collections", "*", "*", "excerpt"] }]` granted to layout evaluation.

sitemapXmlSource() : String
  Returns the fixed XML 1.0 sitemap Liquid source: one `<urlset>` document whose `<url><loc>` entries iterate `urls` in order with each URL HTML-escaped. It takes no data, so the document is produced by `Templating.evaluateSource` from the URL list supplied as context.

patternMatches(pattern: String, path: String) : Flag
  Evaluates Syncpress's portable glob contract (case-sensitive, dotfiles included, full `/`-separated path) for one pattern and path.

outputPathAddress(path: String) : String
  Projects a canonical output file path (such as `feed.xml` or `archive/index.html`) to its canonical site-relative route (such as `/feed.xml` or `/archive/`), or returns empty text when invalid. It is the inverse of `addressOutputPath`.

addressOutputPath(address: String) : String
  Projects a canonical site-relative route to its canonical output file path (mapping directory routes to `.../index.html`), or returns empty text when invalid.

publicationTransactionPrefix(destination: String) : String
  Derives the deterministic sibling transaction prefix for a native destination path, or returns empty text when destination is the filesystem root or invalid.

pageSelectionValid(path: String, data: Layering.Values) : Flag
  Reports whether `build.markup` (or extension fallback) and `build.template` (or `page.html`) on resolved page data are valid well-formed selections.

selectPageProfile(path: String, data: Layering.Values) : String
  Returns the effective markup profile name (`build.markup`, or `"markdown"` for `.md` and `"verbatim"` for `.html`) for a valid selection.

pageSelectionError(path: String, data: Layering.Values) : String
  Returns the normalized error code (`INVALID_PROFILE`, `INVALID_TEMPLATE`, or `UNKNOWN_SOURCE`) for an invalid page selection.

pageSelectionErrorDetail(path: String, data: Layering.Values) : String
  Returns the operator-readable error detail for an invalid page selection.

hasSiteOrigin(site: Configuring.Value) : Flag
  Reports whether accepted `site` configuration defines a valid `origin`.

configuredPath(paths: Configuring.Value, key: String) : String
  Extracts one normalized project-relative path (`content`, `templates`, `public`, `assets`, or `output`) from accepted `paths` configuration.

excerptSeparator(markdown: Configuring.Value) : String
  Extracts the configured `excerptSeparator` string from accepted `markdown` configuration (default `""`).

hasRawExcerpt(body: String, separator: String) : Flag
  Reports whether `separator` is nonempty and occurs literally in an authored document body before Liquid evaluation.

deployFlag(deploy: Configuring.Value, key: String) : Flag
  Extracts a boolean switch (`nojekyll`, `requireNotFound`, or `sitemap`) from accepted `deploy` configuration.

hasConfiguredFeed(deploy: Configuring.Value) : Flag
  Reports whether accepted `deploy` configuration enables an Atom `feed` mapping.

feedField(deploy: Configuring.Value, key: String) : String
  Extracts one text field (`collection`, `path`, `title`, or `description`) from an accepted `deploy.feed` configuration. `path` is `feed.xml` when omitted, by schema default; the other fields return empty text when omitted.

paginationField(entry: Configuring.Value, key: String) : String
  Extracts one text field (`collection`, `route`, `template`, or `title`) from one accepted `deploy.pagination` entry. `template` is `page.html` when omitted, by schema default; the other fields return empty text when omitted.

paginationSourcePath(name: String, number: Number) : String
  Formats the deterministic synthetic source label `[generated]/<name>/<number>` for one generated pagination page.
```
