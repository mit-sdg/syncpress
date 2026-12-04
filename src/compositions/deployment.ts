import { compute, each, form, former, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";
import { AbsoluteSiteUrl, AcceptedConfigFile, ConfiguredDeploy, SiteSettings, SiteUrl } from "./configuration.ts";
import { AuthoredRoutedPage } from "./sources.ts";
import { RenderGateReady } from "./build.ts";
import { RouteOwnerLabel } from "./route-owner-label.ts";

const { Cataloging, Configuring, DeliveryArbitration, Diagnosing, Manifesting, Paginating, Redirecting, Referencing, Routing, Templating } = K;

const RedirectRouteOwner = view("route owner (owner) comes from a redirect", ({ owner }, { from, to, targetKind }, { redirect }) => where(
  Redirecting._all({}).is({ redirect, from, to, targetKind }), compute(C.routeOwnerForRedirect, { redirect }, owner),
)).optional();
export const PaginationEntryMeta = view("pagination configuration for (name)", ({ name }, { collection, templateName, title }, { file, entry }) => where(
  AcceptedConfigFile({}).is({ file }), Configuring._entries({ subject: file, path: ["deploy", "pagination"] }).is({ key: name, value: entry }),
  compute(C.paginationField, { entry, key: "collection" }, collection), compute(C.paginationField, { entry, key: "template" }, templateName),
  compute(C.paginationField, { entry, key: "title" }, title),
)).optional();
const DeploymentRouteOwner = view("deployment owner (owner) of (kind)", ({ owner, kind }, { key }, { redirect, series, page }) => [
  where(is.among(kind, ["redirect"]), Redirecting._all({}).is({ redirect, from: key }),
    compute(C.routeOwnerForRedirect, { redirect }, owner)),
  where(is.among(kind, ["pagination"]), Paginating._allSeries({}).is({ series, name: key }), Paginating._pages({ series }).is({ page }),
    compute(C.routeOwnerForPage, { page }, owner)),
]).optional();
const DeploymentPageSubject = view("pagination page for (subject)", ({ subject }, { page, name, address }, { series }) => where(
  Paginating._allSeries({}).is({ series, name }), Paginating._pages({ series }).is({ page, address }), compute(C.pageSubjectForPage, { page }, subject),
)).optional();
const DeploymentArtifactClaim = view("deployment artifact (claim) from (producer) of (kind)", ({ producer, claim, kind }, { keys }, { key, file, node }) => [
  where(is.among(kind, ["redirect","pagination"]), DeploymentRouteOwner({ owner: producer, kind }).is({ key }),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), compute(C.deploymentFailureYamlPath, { kind, key }, keys)),
  where(is.among(kind, ["nojekyll", "feed", "sitemap"]), AcceptedConfigFile({}).is({ file }), compute(C.routeOwnerForFile, { file }, producer),
    compute(C.deploymentFailureYamlPath, { kind, key: "" }, keys), Configuring._node({ subject: file, path: keys }).is({ node }),
    compute(C.artifactClaimForNode, { node }, claim)),
]).optional();
const SitemapPage = view("sitemap entry at (address)", ({ address }, { url }, { owner }) => where(
  Routing._owner({ address }).is({ owner }), no(Routing._owner({ address: "/404.html" }).is({ owner })),
  no(RedirectRouteOwner({ owner })), AbsoluteSiteUrl({ address }).is({ url }),
)).optional();
export const SitemapUrls = former("sitemap context in route order", (_input, { address, url }) => form({
  urls: each(Routing._claims({}).is({ address })).where(SitemapPage({ address }).is({ url })).form({ url }),
}));
const PaginationItems = former("body context for catalog (catalog) slice (items)", ({ catalog, items }, { item, card, url, title }) =>
  form({ items: each(Cataloging._entries({ catalog }).is({ item, card })).where(
    is.among(item, items), compute(C.cardAddress, { card }, url), compute(C.cardTitle, { card }, title),
  ).form({ url, title }) }),
);
const CatalogItemIds = former("ordered item identities of catalog (catalog)", ({ catalog }, { item }) =>
  each(Cataloging._entries({ catalog }).is({ item })).distinct(item),
);
const PaginationRenderContext = former("layout context for pagination page (page)", ({ page, items, content }, {
  name, collection, title, catalog, site, collections, address, canonicalUrl, number, total, previous, next, path, item, card,
}) => where(
  Paginating._page({ page }).is({ name, address, number, total }),
  whether(Paginating._page({ page }).is({ previous })), whether(Paginating._page({ page }).is({ next })),
  PaginationEntryMeta({ name }).is({ collection, title }), Cataloging._named({ name: collection }).is({ catalog }),
  SiteSettings({}).is({ site }), Cataloging._record({}).is({ catalogs: collections }), whether(AbsoluteSiteUrl({ address }).is({ url: canonicalUrl })),
  compute(C.paginationSourcePath, { name, number }, path),
).form({
  site, collections, page: form({ data: form({ section: "Collection page", title, description: "" }), source: form({ path }), url: address, canonicalUrl, content }),
  pagination: form({ collection, current: number, pages: total, previous, next,
    items: each(Cataloging._entries({ catalog }).is({ item, card })).where(is.among(item, items)).distinct(card) }),
}));
const CheckRequiredNotFound = reaction(({ deploy, enabled, file, line, column }) =>
  when(Manifesting.open({}).responds({})).where(ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "requireNotFound" }, enabled),
    is.among(enabled, [true]), no(AuthoredRoutedPage({}).is({ address: "/404.html" })),
    AcceptedConfigFile({}).is({ file }), Configuring._location({ subject: file, path: ["deploy", "requireNotFound"] }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", code: "MISSING_NOT_FOUND", source: "site.yaml", line, column, message: "A published content page must claim /404.html." })),
);
const EmitNojekyllMarker = reaction(({ deploy, enabled, file, node, producer, claim }) =>
  when(Manifesting.open({}).responds({})).where(ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "nojekyll" }, enabled),
    is.among(enabled, [true]), AcceptedConfigFile({}).is({ file }), Configuring._node({ subject: file, path: ["deploy", "nojekyll"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim),
  ).then(Manifesting.intend({ producer, claim, path: ".nojekyll", content: "", medium: "text/plain" })),
);
const InvalidFeedEntry = view("invalid Atom entry in (catalog)", ({ catalog }, { item }, { card, address, updated }) => [
  where(Cataloging._entries({ catalog }).is({ item, card }), compute(C.cardAddress, { card }, address), no(Routing._owner({ address }))),
  where(Cataloging._entries({ catalog }).is({ item, card }), compute(C.cardAddress, { card }, address), Routing._owner({ address }),
    compute(C.feedEntryUpdated, { card }, updated), is.among(updated, [""])),
]).many();
const FeedRenderContext = former("Atom context for (catalog) and (link)", ({ catalog, link, title, subtitle }, { card, address, url, entryTitle, updated, summary }) => form({
  title, subtitle, link,
  updated: each(Cataloging._entries({ catalog }).is({ card })).where(compute(C.feedEntryUpdated, { card }, updated))
    .arranged(updated, "descending").first(updated),
  entries: each(Cataloging._entries({ catalog }).is({ card })).where(
    compute(C.cardAddress, { card }, address), AbsoluteSiteUrl({ address }).is({ url }),
    compute(C.cardTitle, { card }, entryTitle), compute(C.feedEntryUpdated, { card }, updated), compute(C.cardSummary, { card }, summary),
  ).form({ url, title: entryTitle, updated, summary }),
}));
const ReportMissingFeedCollection = reaction(({ deploy, enabled, collection, file, line, column }) =>
  when(Manifesting.open({}).responds({})).where(
    ConfiguredDeploy({}).is({ deploy }), compute(C.hasConfiguredFeed, { deploy }, enabled), is.among(enabled, [true]),
    compute(C.feedField, { deploy, key: "collection" }, collection), no(Cataloging._named({ name: collection })),
    AcceptedConfigFile({}).is({ file }), Configuring._location({ subject: file, path: ["deploy", "feed", "collection"] }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", code: "FEED_COLLECTION_NOT_FOUND", source: "site.yaml", line, column, message: "The feed collection is not defined." })),
);
const ReportFeedOriginRequired = reaction(({ deploy, enabled, site, origin, file, line, column }) =>
  when(Manifesting.open({}).responds({})).where(
    ConfiguredDeploy({}).is({ deploy }), compute(C.hasConfiguredFeed, { deploy }, enabled), is.among(enabled, [true]),
    SiteSettings({}).is({ site }), compute(C.hasSiteOrigin, { site }, origin), is.among(origin, [false]),
    AcceptedConfigFile({}).is({ file }), Configuring._location({ subject: file, path: ["deploy", "feed"] }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", code: "ORIGIN_REQUIRED", source: "site.yaml", line, column, message: "An Atom feed requires site.origin." })),
);
const ReportInvalidFeedEntries = reaction(({ deploy, enabled, collection, catalog, file, line, column }) =>
  when(Manifesting.open({}).responds({})).where(
    ConfiguredDeploy({}).is({ deploy }), compute(C.hasConfiguredFeed, { deploy }, enabled), is.among(enabled, [true]),
    compute(C.feedField, { deploy, key: "collection" }, collection), Cataloging._named({ name: collection }).is({ catalog }), InvalidFeedEntry({ catalog }),
    AcceptedConfigFile({}).is({ file }), Configuring._location({ subject: file, path: ["deploy", "feed"] }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", code: "INVALID_FEED_ENTRY", source: "site.yaml", line, column, message: "A feed entry needs a claimed URL and a valid date." })),
);
const RenderConfiguredFeed = reaction(({ deploy, enabled, collection, catalog, file, subject, path, address, link,
  siteTitle, siteDescription, feedTitle, feedDescription, titleFallback, subtitleFallback, title, subtitle, source }) =>
  when(Manifesting.open({}).responds({})).where(
    ConfiguredDeploy({}).is({ deploy }), compute(C.hasConfiguredFeed, { deploy }, enabled), is.among(enabled, [true]),
    compute(C.feedField, { deploy, key: "collection" }, collection), Cataloging._named({ name: collection }).is({ catalog }), no(InvalidFeedEntry({ catalog })),
    compute(C.feedField, { deploy, key: "path" }, path), compute(C.outputPathAddress, { path }, address), AbsoluteSiteUrl({ address }).is({ url: link }),
    AcceptedConfigFile({}).is({ file }),
    whether(Configuring._value({ subject: file, path: ["site", "title"] }).is({ value: siteTitle })),
    whether(Configuring._value({ subject: file, path: ["site", "description"] }).is({ value: siteDescription })),
    whether(Configuring._value({ subject: file, path: ["deploy", "feed", "title"] }).is({ value: feedTitle })),
    whether(Configuring._value({ subject: file, path: ["deploy", "feed", "description"] }).is({ value: feedDescription })),
    compute(C.textOr, { value: siteTitle, otherwise: "Syncpress" }, titleFallback),
    compute(C.textOr, { value: siteDescription, otherwise: "" }, subtitleFallback),
    compute(C.textOr, { value: feedTitle, otherwise: titleFallback }, title),
    compute(C.textOr, { value: feedDescription, otherwise: subtitleFallback }, subtitle),
    compute(C.pageSubjectForFile, { file }, subject), compute(C.atomFeedSource, {}, source),
  ).then(Templating.evaluateSource({ subject, part: "feed", source, trusted: [],
    context: FeedRenderContext({ catalog, link, title, subtitle }) as unknown as Parameters<typeof Templating.evaluateSource>[0]["context"],
  })),
);
const StageRenderedFeed = reaction(({ subject, content, file, deploy, path, node, producer, claim }) =>
  when(Templating.evaluateSource({ subject, part: "feed" }).responds({ status: "rendered", output: content })).where(
    AcceptedConfigFile({}).is({ file }), compute(C.pageSubjectForFile, { file }, subject),
    ConfiguredDeploy({}).is({ deploy }), compute(C.feedField, { deploy, key: "path" }, path),
    Configuring._node({ subject: file, path: ["deploy", "feed"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim),
  ).then(Manifesting.intend({ producer, claim, path, content, medium: "application/atom+xml" })),
);
const DiagnoseFeedRenderFailures = reaction(({ code, message, line, column }) =>
  when(Templating.evaluateSource({ part: "feed" }).responds({ status: "failed", code, message, line, column }))
    .then(Diagnosing.report({ scope: "deployment", severity: "error", source: "site.yaml", code, message, line, column })),
);
const ClaimRedirectRoutes = reaction(({ redirect, address, owner }) =>
  when(Manifesting.open({}).responds({})).where(Redirecting._all({}).is({ redirect, from: address }), compute(C.routeOwnerForRedirect, { redirect }, owner))
    .then(Routing.claim({ owner, address })),
);
const EmitClaimedRedirects = reaction(({ owner, address, term, kind, target, canonical, path, claim, content }) =>
  when(Routing.claim({ owner, address }).responds({ status: "claimed" })).where(
    RedirectRouteOwner({ owner }).is({ to: term, targetKind: kind }),
    compute(C.addressOutputPath, { address }, path), compute(C.artifactClaimForOwner, { owner }, claim),
  ).then(
    where(is.among(kind, ["external"]), compute(C.redirectHtmlDocument, { target: term, canonical: term }, content))
      .then(Manifesting.intend({ producer: owner, claim, path, content, medium: "text/html" })).named("external"),
    where(is.among(kind, ["local"]), SiteUrl({ target: term }).is({ url: target }), AbsoluteSiteUrl({ address: term }).is({ url: canonical }),
      compute(C.redirectHtmlDocument, { target, canonical }, content))
      .then(Manifesting.intend({ producer: owner, claim, path, content, medium: "text/html" })).named("origin"),
    where(is.among(kind, ["local"]), SiteUrl({ target: term }).is({ url: target }), no(AbsoluteSiteUrl({ address: term })),
      compute(C.redirectHtmlDocument, { target, canonical: target }, content))
      .then(Manifesting.intend({ producer: owner, claim, path, content, medium: "text/html" })).named("local"),
  ),
);
const PaginateDeclaredSeries = reaction(({ series, name, collection, catalog, templateName }) =>
  when(Manifesting.open({}).responds({})).where(
    Paginating._allSeries({}).is({ series, name }), PaginationEntryMeta({ name }).is({ collection, templateName }),
    Cataloging._named({ name: collection }).is({ catalog }), Templating._template({ name: templateName }),
  ).then(Paginating.paginate({ series, items: CatalogItemIds({ catalog }) as unknown as Parameters<typeof Paginating.paginate>[0]["items"] })),
);
const DiagnoseMissingPaginationTargets = reaction(({ name, collection, templateName, file, keys, line, column }) =>
  when(Manifesting.open({}).responds({})).where(Paginating._allSeries({}).is({ name }), AcceptedConfigFile({}).is({ file }),
    compute(C.deploymentFailureYamlPath, { kind: "pagination", key: name }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column })).then(
    where(PaginationEntryMeta({ name }).is({ collection }), no(Cataloging._named({ name: collection })))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", source: "site.yaml", line, column, code: "PAGINATION_COLLECTION_NOT_FOUND", message: "The pagination collection is not defined." })).named("collection"),
    where(PaginationEntryMeta({ name }).is({ templateName }), no(Templating._template({ name: templateName })))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", source: "site.yaml", line, column, code: "TEMPLATE_NOT_FOUND", message: "The pagination template is not defined." })).named("template"),
  ),
);
const ClaimPaginationRoutes = reaction(({ series, page, address, owner }) =>
  when(Paginating.paginate({ series }).responds({})).where(
    Paginating._pages({ series }).is({ page, address }), compute(C.routeOwnerForPage, { page }, owner),
  ).then(Routing.claim({ owner, address })),
);
const RenderPaginationBodies = reaction(({ owner, series, page, items, name, collection, catalog, subject, source }) =>
  when(Routing.claim({ owner }).responds({ status: "claimed" })).where(
    DeploymentRouteOwner({ owner, kind: "pagination" }).is({ key: name }), PaginationEntryMeta({ name }).is({ collection }),
    Cataloging._named({ name: collection }).is({ catalog }),
    Paginating._series({ name }).is({ series }), Paginating._pages({ series }).is({ page, items }),
    compute(C.routeOwnerForPage, { page }, owner), compute(C.pageSubjectForPage, { page }, subject), compute(C.paginationBodySource, {}, source),
  ).then(Templating.evaluateSource({ subject, part: "pagination-body", source, trusted: [],
    context: PaginationItems({ catalog, items }) as unknown as Parameters<typeof Templating.evaluateSource>[0]["context"],
  })),
);
const RenderClaimedPaginationPages = reaction(({ series, page, items, name, content, templateName, template, subject, trusted }) =>
  when(Templating.evaluateSource({ subject, part: "pagination-body" }).responds({ status: "rendered", output: content })).where(
    DeploymentPageSubject({ subject }).is({ name, page }), PaginationEntryMeta({ name }).is({ templateName }),
    Paginating._series({ name }).is({ series }), Paginating._pages({ series }).is({ page, items }),
    Templating._template({ name: templateName }).is({ template }), compute(C.trustedLayoutPaths, {}, trusted),
  ).then(Templating.evaluateTemplate({ template, subject, part: "layout", trusted,
    context: PaginationRenderContext({ page, items, content }) as unknown as Parameters<typeof Templating.evaluateTemplate>[0]["context"],
  })),
);
const SettledPaginationLayoutsStageOutput = reaction(({ subject, page, address, text, producer, claim, path }) =>
  when(Referencing.scan({ subject, part: "layout" }).responds({ completed: true })).where(
    DeploymentPageSubject({ subject }).is({ page, address }), compute(C.routeOwnerForPage, { page }, producer), Routing._address({ owner: producer }).is({ address }),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), compute(C.addressOutputPath, { address }, path),
    Referencing._finished({ subject, part: "layout" }).is({ text }),
  ).then(Manifesting.intend({ producer, claim, path, content: text, medium: "text/html" })),
);

const ResolvedPaginationLayoutsStageOutput = reaction(({ subject, page, address, text, producer, claim, path }) =>
  when(Referencing.resolve({}).responds({ status: "resolved", subject, part: "layout", completed: true })).where(
    DeploymentPageSubject({ subject }).is({ page, address }), compute(C.routeOwnerForPage, { page }, producer), Routing._address({ owner: producer }).is({ address }),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), compute(C.addressOutputPath, { address }, path),
    Referencing._finished({ subject, part: "layout" }).is({ text }),
  ).then(Manifesting.intend({ producer, claim, path, content: text, medium: "text/html" })),
);

const DiagnoseDeploymentArtifactIntents = reaction(({ producer, claim, path, status, code, detail, file, keys, line, column, diagnostic, competing, label }) =>
  when(Manifesting.intend({ producer, claim, path }).responds({ status, code, detail })).where(
    is.among(status, ["contested", "invalid"]), AcceptedConfigFile({}).is({ file }),
  ).then(
    where(DeploymentArtifactClaim({ producer, claim, kind: "nojekyll" }).is({ keys }),
      Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("nojekyll"),
    where(DeploymentArtifactClaim({ producer, claim, kind: "feed" }).is({ keys }),
      Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("feed"),
    where(DeploymentArtifactClaim({ producer, claim, kind: "sitemap" }).is({ keys }),
      Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("sitemap"),
    where(DeploymentArtifactClaim({ producer, claim, kind: "redirect" }).is({ keys }),
      Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("redirect"),
    where(DeploymentArtifactClaim({ producer, claim, kind: "pagination" }).is({ keys }),
      Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("pagination"),
  ).then(where(is.among(status, ["contested"]), Manifesting._producers({ path }).is({ producer: competing }), RouteOwnerLabel({ owner: competing }).is({ label }))
    .then(Diagnosing.addRelatedLocation({ diagnostic, source: label, note: "Competing output producer" }))),
);
const DiagnoseDeploymentRouteClaims = reaction(({ owner, status, holder, code, detail, file, keys, key, line, column, diagnostic, label }) =>
  when(Routing.claim({ owner }).responds({ status, holder, code, detail })).where(
    is.among(status, ["taken", "invalid"]), AcceptedConfigFile({}).is({ file }),
  ).then(
    where(DeploymentRouteOwner({ owner, kind: "redirect" }).is({ key }),
      compute(C.deploymentFailureYamlPath, { kind: "redirect", key }, keys), Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("redirect"),
    where(DeploymentRouteOwner({ owner, kind: "pagination" }).is({ key }),
      compute(C.deploymentFailureYamlPath, { kind: "pagination", key }, keys), Configuring._location({ subject: file, path: keys }).is({ line, column }))
      .then(Diagnosing.report({ scope: "deployment", severity: "error", code, message: detail, source: "site.yaml", line, column }).responds({ diagnostic })).named("pagination"),
  ).then(where(is.among(status, ["taken"]), RouteOwnerLabel({ owner: holder }).is({ label }))
    .then(Diagnosing.addRelatedLocation({ diagnostic, source: label, note: "Competing route owner" }))),
);
const RenderSitemap = reaction(({ deploy, enabled, file, subject, source }) =>
  when(Manifesting.open({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ interrupted: false }),
    Manifesting._phase({}).is({ phase: "OPEN" }), no(Manifesting._open({})), ConfiguredDeploy({}).is({ deploy }),
    compute(C.deployFlag, { deploy, key: "sitemap" }, enabled), is.among(enabled, [true]),
    AcceptedConfigFile({}).is({ file }), compute(C.pageSubjectForFile, { file }, subject), compute(C.sitemapXmlSource, {}, source),
  ).then(
    where(RenderGateReady({})).then(Templating.evaluateSource({ subject, part: "sitemap", source, context: SitemapUrls({}) as unknown as Parameters<typeof Templating.evaluateSource>[0]["context"], trusted: [] })).named("complete"),
    where(no(RenderGateReady({})), Diagnosing._clean({}).is({ clean: false })).then(Templating.evaluateSource({ subject, part: "sitemap", source, context: SitemapUrls({}) as unknown as Parameters<typeof Templating.evaluateSource>[0]["context"], trusted: [] })).named("errors"),
  ),
);
const StageSitemap = reaction(({ subject, content, file, site, origin, node, producer, claim }) =>
  when(Templating.evaluateSource({ subject, part: "sitemap" }).responds({ status: "rendered", output: content })).where(
    AcceptedConfigFile({}).is({ file }), compute(C.pageSubjectForFile, { file }, subject), SiteSettings({}).is({ site }),
    compute(C.hasSiteOrigin, { site }, origin), is.among(origin, [true]),
    Configuring._node({ subject: file, path: ["deploy", "sitemap"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim),
  ).then(Manifesting.intend({ producer, claim, path: "sitemap.xml", content, medium: "application/xml" })),
);
const DiagnosePaginationBodyFailures = reaction(({ subject, reported, source, code, message, line, column }) =>
  when(Templating.evaluateSource({ subject, part: "pagination-body" }).responds({ status: "failed", code, message, source: reported, line, column })).where(
    DeploymentPageSubject({ subject }), compute(C.fallbackDiagnosticSource, { reported, fallback: "site.yaml" }, source),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", source: source, code, message, line, column })),
);
const DiagnosePaginationLayoutFailures = reaction(({ subject, reported, source, code, message, line, column }) =>
  when(Templating.evaluateTemplate({ subject, part: "layout" }).responds({ status: "failed", code, message, source: reported, line, column })).where(
    DeploymentPageSubject({ subject }), compute(C.fallbackDiagnosticSource, { reported, fallback: "site.yaml" }, source),
  ).then(Diagnosing.report({ scope: "deployment", severity: "error", source: source, code, message, line, column })),
);
const DiagnoseSitemapRenderFailures = reaction(({ code, message, line, column }) =>
  when(Templating.evaluateSource({ part: "sitemap" }).responds({ status: "failed", code, message, line, column })).then(Diagnosing.report({ scope: "deployment", severity: "error", source: "site.yaml", code, message, line, column })),
);

export const deployment = {
  RedirectRouteOwner, PaginationEntryMeta, DeploymentRouteOwner, DeploymentArtifactClaim, DeploymentPageSubject, SitemapPage, SitemapUrls,
  CatalogItemIds, PaginationRenderContext, CheckRequiredNotFound, EmitNojekyllMarker, InvalidFeedEntry, FeedRenderContext,
  ReportMissingFeedCollection, ReportFeedOriginRequired, ReportInvalidFeedEntries, RenderConfiguredFeed, StageRenderedFeed, DiagnoseFeedRenderFailures, ClaimRedirectRoutes,
  EmitClaimedRedirects, PaginateDeclaredSeries, DiagnoseMissingPaginationTargets, ClaimPaginationRoutes, PaginationItems, RenderPaginationBodies, RenderClaimedPaginationPages,
  SettledPaginationLayoutsStageOutput, ResolvedPaginationLayoutsStageOutput, RenderSitemap, StageSitemap, DiagnoseDeploymentArtifactIntents,
  DiagnoseDeploymentRouteClaims, DiagnosePaginationBodyFailures, DiagnosePaginationLayoutFailures, DiagnoseSitemapRenderFailures,
};
