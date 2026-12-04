import { compute, each, form, former, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";
import { AcceptedConfigFile, ConfiguredMarkdown } from "./configuration.ts";
import { RouteOwnerLabel } from "./route-owner-label.ts";

const { Cataloging, Configuring, Converting, Diagnosing, DocumentParsing, Filing, Layering, Manifesting, Routing, Templating } = K;

const documentPattern = "**/*.{md,html}";
const documentPath = (path: symbol, matches: symbol) => [
  compute(C.patternMatches, { pattern: documentPattern, path }, matches), is.among(matches, [true]),
] as const;
const contentFiles = (root: symbol, file: symbol, path: symbol) => [
  Filing._named({ name: "content" }).is({ root }), Filing._under({ root, prefix: "" }).is({ file, path }),
] as const;
type Parsed = { body: symbol; bodyLine?: symbol };
function publicationFacts(file: symbol, parsed?: Parsed) {
  const document = DocumentParsing._document({ subject: file });
  const parsedDocument = parsed === undefined ? document : parsed.bodyLine === undefined
    ? document.is({ body: parsed.body })
    : document.is({ body: parsed.body, bodyLine: parsed.bodyLine });
  return [
    parsedDocument, Layering._present({ subject: file }),
    Layering._flag({ subject: file, path: ["build", "publish"], otherwise: true }).is({ value: true }),
  ] as const;
}

export const ContentDocumentFile = view("authored content document file", (_in, { file, path }, { root, matches }) => where(
  ...contentFiles(root, file, path), ...documentPath(path, matches),
)).many();
const DocumentLayerRow = view("layer row for document file (file)", ({ file }, { rank, values }, { configFile, entry, pattern, matches, path }) => [
  where(
    Filing._file({ file }).is({ path }), AcceptedConfigFile({}).is({ file: configFile }),
    Configuring._items({ subject: configFile, path: ["defaults"] }).is({ index: rank, value: entry }),
    compute(C.defaultRuleMatch, { entry }, pattern), compute(C.patternMatches, { pattern, path }, matches), is.among(matches, [true]),
    compute(C.defaultRuleValues, { entry }, values),
  ),
  where(DocumentParsing._document({ subject: file }).is({ attributes: values }), compute(C.frontMatterRank, {}, rank)),
]).many();
const DocumentLayerSpecs = former("complete layer list for (file)", ({ file }, { rank, values }) =>
  each(DocumentLayerRow({ file }).is({ rank, values })).form({ rank, values }),
);
export const PublishedContentDocument = view("published content document", (_in, { file, path, body, bodyLine, owner, data }) => where(
  ContentDocumentFile({}).is({ file, path }), ...publicationFacts(file, { body, bodyLine }),
  Layering._resolved({ subject: file }).is({ values: data }), compute(C.routeOwnerForFile, { file }, owner),
)).many();
export const AuthoredRoutedPage = view("authored routed page", (_in, { file, path, body, bodyLine, owner, data, address }) => where(
  PublishedContentDocument({}).is({ file, path, body, bodyLine, owner, data }), Routing._address({ owner }).is({ address }),
)).many();

// Narrow the same authored relation before testing publication or reading payloads.
// Matching a view's output would first materialize the entire unkeyed view.
type SourceCandidate = { root: symbol; file: symbol; path: symbol; matches: symbol };
function publishedFile({ root, file, path, matches }: SourceCandidate) {
  return [
    Filing._named({ name: "content" }).is({ root }), Filing._file({ file }).is({ root, path }),
    ...documentPath(path, matches), ...publicationFacts(file),
  ] as const;
}
type PageCandidate = SourceCandidate & { owner: symbol; address?: symbol };
function routedPublication({ file, path, matches, owner, address }: PageCandidate, parsed?: Parsed) {
  const route = Routing._address({ owner });
  return [
    compute(C.routeOwnerForFile, { file }, owner), address === undefined ? route : route.is({ address }),
    ...documentPath(path, matches), ...publicationFacts(file, parsed),
  ] as const;
}
export function authoredPageByOwner(page: PageCandidate, parsed?: Parsed) {
  return [...contentFiles(page.root, page.file, page.path), ...routedPublication(page, parsed)] as const;
}
export function authoredPageBySubject({ subject, ...page }: PageCandidate & { subject: symbol }) {
  return [
    ...contentFiles(page.root, page.file, page.path), compute(C.pageSubjectForFile, { file: page.file }, subject),
    ...routedPublication(page),
  ] as const;
}
const PublicationCard = former("publication card for (file)", ({ file }, { path, address, data, excerpt, owner }) => where(
  Filing._file({ file }).is({ path }), Layering._resolved({ subject: file }).is({ values: data }),
  compute(C.routeOwnerForFile, { file }, owner), Routing._address({ owner }).is({ address }),
  whether(Converting._for({ subject: file, part: "excerpt" }).is({ output: excerpt })),
).form({ data, url: address, excerpt, source: form({ path }) }));

const DefineLoadedTemplates = reaction(({ root, file, path, text }) =>
  when(Filing.replaceTreeFromDirectory({ name: "templates" }).responds({ status: "loaded", root })).where(
    Filing._under({ root, prefix: "" }).is({ file, path }), Filing._text({ file }).is({ text }),
  ).then(Templating.define({ name: path, source: text })),
);
const DiagnoseTemplateDefinitionErrors = reaction(({ path, code, message, line, column }) =>
  when(Templating.define({ name: path }).responds({ status: "invalid", code, message, line, column }))
    .then(Diagnosing.report({ scope: "templates", severity: "error", source: path, code, message, line, column })),
);
const DiagnoseUndecodableSourceText = reaction(({ name, root, file, path }) =>
  when(Filing.replaceTreeFromDirectory({ name }).responds({ status: "loaded", root })).then(
    where(is.among(name, ["templates"]), Filing._under({ root, prefix: "" }).is({ file, path }), no(Filing._text({ file })))
      .then(Diagnosing.report({ scope: "sources", severity: "error", source: path, code: "INVALID_ENCODING", message: "The template is not valid UTF-8." })).named("template"),
    where(is.among(name, ["content"]), ContentDocumentFile({}).is({ file, path }), no(Filing._text({ file })))
      .then(Diagnosing.report({ scope: "sources", severity: "error", source: path, code: "INVALID_ENCODING", message: "The content document is not valid UTF-8." })).named("document"),
  ),
);
const ParseLoadedContentDocuments = reaction(({ file, text }) =>
  when(Filing.replaceTreeFromDirectory({ name: "content" }).responds({ status: "loaded" })).where(
    ContentDocumentFile({}).is({ file }), Filing._text({ file }).is({ text }),
  ).then(DocumentParsing.parseDocument({ subject: file, text })),
);
const DiagnoseMalformedFrontMatter = reaction(({ file, path, code, detail, line, column }) =>
  when(DocumentParsing.parseDocument({ subject: file }).responds({ status: "malformed", code, detail, line, column })).where(
    Filing._file({ file }).is({ path }),
  ).then(Diagnosing.report({ scope: "sources", severity: "error", source: path, code, message: detail, line, column })),
);
const SetDocumentLayers = reaction(({ file }) =>
  when(DocumentParsing.parseDocument({ subject: file }).responds({ status: "parsed" }))
    .then(Layering.setLayers({ subject: file, layers: DocumentLayerSpecs({ file }) as unknown as Parameters<typeof Layering.setLayers>[0]["layers"] })),
);
const ClaimPublishedPageRoutes = reaction(({ file, path, owner, value, valid, address, nonempty, root, matches }) =>
  when(Layering.setLayers({ subject: file }).responds({})).where(
    ...publishedFile({ file, path, root, matches }), compute(C.routeOwnerForFile, { file }, owner),
  ).then(
    where(Layering._value({ subject: file, path: ["build", "route"] }).is({ value }), compute(C.isStringLayerValue, { value }, valid),
      is.among(valid, [true]), compute(C.asStringLayerValue, { value }, address)).then(Routing.claim({ owner, address })).named("explicit"),
    where(no(Layering._value({ subject: file, path: ["build", "route"] })), Filing._file({ file }).is({ path }), compute(C.deriveAddress, { path }, address),
      compute(C.isNonemptyBoundaryText, { value: address }, nonempty), is.among(nonempty, [true])).then(Routing.claim({ owner, address })).named("derived"),
  ),
);
const DiagnoseUnclaimableContentRoutes = reaction(({ file, path, value, valid, address, root, matches }) =>
  when(Layering.setLayers({ subject: file }).responds({})).where(...publishedFile({ file, path, root, matches })).then(
    where(Layering._value({ subject: file, path: ["build", "route"] }).is({ value }), compute(C.isStringLayerValue, { value }, valid), is.among(valid, [false]))
      .then(Diagnosing.report({ scope: "routing", severity: "error", source: path, code: "INVALID_ADDRESS", message: "A configured route must be canonical text." })).named("non-text"),
    where(no(Layering._value({ subject: file, path: ["build", "route"] })), compute(C.deriveAddress, { path }, address), is.among(address, [""]))
      .then(Diagnosing.report({ scope: "routing", severity: "error", source: path, code: "INVALID_ADDRESS", message: "A canonical route could not be derived." })).named("underivable"),
  ),
);
const DiagnoseContentRouteClaims = reaction(({ owner, status, holder, path, code, detail, diagnostic, label }) =>
  when(Routing.claim({ owner }).responds({ status, holder, code, detail })).where(
    is.among(status, ["taken", "invalid"]), PublishedContentDocument({}).is({ owner, path }),
  ).then(Diagnosing.report({ scope: "routing", severity: "error", source: path, code, message: detail }).responds({ diagnostic }))
    .then(where(is.among(status, ["taken"]), RouteOwnerLabel({ owner: holder }).is({ label }))
      .then(Diagnosing.addRelatedLocation({ diagnostic, source: label, note: "Competing route owner" }))),
);
const ConvertRoutedPageExcerpts = reaction(({ owner, file, body, path, data, markdown, separator, hasExcerpt, valid, profileName, profile, source, root, matches }) =>
  when(Routing.claim({ owner }).responds({ status: "claimed" })).where(
    ...authoredPageByOwner({ root, matches, file, path, owner }, { body }), ConfiguredMarkdown({}).is({ markdown }),
    compute(C.excerptSeparator, { markdown }, separator), compute(C.hasRawExcerpt, { body, separator }, hasExcerpt), is.among(hasExcerpt, [true]),
    Layering._resolved({ subject: file }).is({ values: data }),
    compute(C.pageSelectionValid, { path, data }, valid), is.among(valid, [true]), compute(C.selectPageProfile, { path, data }, profileName),
    Converting._profile({ name: profileName }).is({ profile }), compute(C.selectRawExcerpt, { body, separator }, source),
  ).then(Converting.convert({ subject: file, part: "excerpt", profile, source })),
);
const DiagnoseExcerptSelections = reaction(({ owner, file, body, path, data, markdown, separator, hasExcerpt, valid, profileName, code, detail, root, matches }) =>
  when(Routing.claim({ owner }).responds({ status: "claimed" })).where(
    ...authoredPageByOwner({ root, matches, file, path, owner }, { body }), ConfiguredMarkdown({}).is({ markdown }),
    compute(C.excerptSeparator, { markdown }, separator), compute(C.hasRawExcerpt, { body, separator }, hasExcerpt), is.among(hasExcerpt, [true]),
    Layering._resolved({ subject: file }).is({ values: data }),
    compute(C.pageSelectionValid, { path, data }, valid),
  ).then(
    where(is.among(valid, [false]), compute(C.pageSelectionError, { path, data }, code), compute(C.pageSelectionErrorDetail, { path, data }, detail))
      .then(Diagnosing.report({ scope: "excerpt", severity: "error", source: path, code, message: detail })).named("selection"),
    where(is.among(valid, [true]), compute(C.selectPageProfile, { path, data }, profileName), no(Converting._profile({ name: profileName })))
      .then(Diagnosing.report({ scope: "excerpt", severity: "error", source: path, code: "PROFILE_NOT_FOUND", message: "The selected rendering profile is not defined." })).named("profile"),
  ),
);
const DiagnoseExcerptConversionFailures = reaction(({ file, path, code, detail }) =>
  when(Converting.convert({ subject: file, part: "excerpt" }).responds({ status: "failed", code, detail })).where(
    Filing._file({ file }).is({ path }),
  ).then(Diagnosing.report({ scope: "excerpt", severity: "error", source: path, code, message: detail })),
);
const IndexExcerptedPagesInCatalogs = reaction(({ file, path, catalog }) =>
  when(Converting.convert({ subject: file, part: "excerpt" }).responds({ status: "converted" })).where(
    AuthoredRoutedPage({}).is({ file, path }), Cataloging._catalogs({}).is({ catalog }),
  ).then(Cataloging.index({ catalog, item: file, path, tiebreak: path, card: PublicationCard({ file }) })),
);
const IndexUnexcerptedPagesInCatalogs = reaction(({ owner, file, path, body, markdown, separator, hasExcerpt, catalog, root, matches }) =>
  when(Routing.claim({ owner }).responds({ status: "claimed" })).where(
    ...authoredPageByOwner({ root, matches, file, path, owner }, { body }), ConfiguredMarkdown({}).is({ markdown }),
    compute(C.excerptSeparator, { markdown }, separator), compute(C.hasRawExcerpt, { body, separator }, hasExcerpt), is.among(hasExcerpt, [false]),
    Cataloging._catalogs({}).is({ catalog }),
  ).then(Cataloging.index({ catalog, item: file, path, tiebreak: path, card: PublicationCard({ file }) })),
);
const DiagnoseCatalogIndexFailures = reaction(({ path, code, detail }) =>
  when(Cataloging.index({ path }).responds({ status: "invalid", code, detail }))
    .then(Diagnosing.report({ scope: "cataloging", severity: "error", source: path, code, message: detail })),
);
const StagePublicFilesOnManifestOpen = reaction(({ root, file, path, content, producer, claim }) =>
  when(Manifesting.open({}).responds({})).where(
    Filing._named({ name: "public" }).is({ root }), Filing._under({ root, prefix: "" }).is({ file, path }), Filing._file({ file }).is({ content }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForOwner, { owner: producer }, claim),
  ).then(Manifesting.intend({ producer, claim, path, content, medium: "application/octet-stream" })),
);
const DiagnosePublicManifestFailures = reaction(({ producer, path, status, code, detail, root, file, diagnostic, other, label }) =>
  when(Manifesting.intend({ producer, path }).responds({ status, code, detail })).where(
    is.among(status, ["invalid", "contested"]), Filing._named({ name: "public" }).is({ root }),
    Filing._at({ root, path }).is({ file }), compute(C.routeOwnerForFile, { file }, producer),
  ).then(Diagnosing.report({ scope: "public", severity: "error", source: path, code, message: detail }).responds({ diagnostic }))
    .then(where(is.among(status, ["contested"]), Manifesting._producers({ path }).is({ producer: other }), RouteOwnerLabel({ owner: other }).is({ label }))
      .then(Diagnosing.addRelatedLocation({ diagnostic, source: label, note: "Competing output producer" }))),
);

export const sources = {
  ContentDocumentFile, DocumentLayerRow, DocumentLayerSpecs, PublishedContentDocument, AuthoredRoutedPage, PublicationCard,
  DefineLoadedTemplates, DiagnoseTemplateDefinitionErrors, DiagnoseUndecodableSourceText, ParseLoadedContentDocuments,
  DiagnoseMalformedFrontMatter, SetDocumentLayers, ClaimPublishedPageRoutes, DiagnoseUnclaimableContentRoutes, DiagnoseContentRouteClaims,
  ConvertRoutedPageExcerpts, DiagnoseExcerptSelections, DiagnoseExcerptConversionFailures, IndexExcerptedPagesInCatalogs, IndexUnexcerptedPagesInCatalogs,
  DiagnoseCatalogIndexFailures, StagePublicFilesOnManifestOpen, DiagnosePublicManifestFailures,
};
