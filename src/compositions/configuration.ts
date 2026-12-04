import { compute, is, reaction, view, when, where } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";

const { Cataloging, Configuring, Converting, Diagnosing, Filing, Paginating, Redirecting, Transcoding } = K;

export const SettingsDocument = view("UTF-8 site settings document", (_input, { file, text }, { root }) => where(
  Filing._named({ name: "settings" }).is({ root }),
  Filing._at({ root, path: "site.yaml" }).is({ file }), Filing._text({ file }).is({ text }),
)).optional();

export const AcceptedConfigFile = view("accepted configuration file", (_input, { file }, { root }) => where(
  Filing._named({ name: "settings" }).is({ root }),
  Filing._at({ root, path: "site.yaml" }).is({ file }),
  Configuring._accepted({ subject: file }),
)).optional();

export const SiteSettings = view("accepted site settings", (_input, { site, base }, { file }) => where(
  AcceptedConfigFile({}).is({ file }), Configuring._value({ subject: file, path: ["site"] }).is({ value: site }),
  compute(C.siteBasePath, { site }, base),
)).optional();
export const ConfiguredPaths = view("accepted paths", (_input, { paths }, { file }) => where(
  AcceptedConfigFile({}).is({ file }), Configuring._value({ subject: file, path: ["paths"] }).is({ value: paths }),
)).optional();
export const ConfiguredMarkdown = view("accepted Markdown settings", (_input, { markdown }, { file }) => where(
  AcceptedConfigFile({}).is({ file }), Configuring._value({ subject: file, path: ["markdown"] }).is({ value: markdown }),
)).optional();
export const ConfiguredDeploy = view("accepted deployment settings", (_input, { deploy }, { file }) => where(
  AcceptedConfigFile({}).is({ file }), Configuring._value({ subject: file, path: ["deploy"] }).is({ value: deploy }),
)).optional();
export const SiteUrl = view("deployed address for (target)", ({ target }, { url }, { base }) => where(
  SiteSettings({}).is({ base }), compute(C.projectSiteUrl, { base, target }, url),
)).optional();
export const AbsoluteSiteUrl = view("absolute address for (address)", ({ address }, { url }, { site, base, origin, configured }) => where(
  SiteSettings({}).is({ site, base }), compute(C.hasSiteOrigin, { site }, configured), is.among(configured, [true]),
  compute(C.siteOrigin, { site }, origin), compute(C.projectAbsoluteSiteUrl, { base, origin, address }, url),
)).optional();

const DiagnoseLoadedConfigurationProblems = reaction(({ file, code, message, line, column }) =>
  when(Configuring.load({ subject: file }).responds({ status: "invalid" }))
    .where(Configuring._problems({ subject: file }).is({ code, message, line, column }))
    .then(Diagnosing.report({ scope: "configuration", severity: "error", code, message, source: "site.yaml", line, column })),
);
const DeclareMarkdownProfiles = reaction(({ file, markdown, extensions, raw, headingIds }) =>
  when(Configuring.load({ subject: file }).responds({ status: "accepted" })).where(
    Configuring._value({ subject: file, path: ["markdown"] }).is({ value: markdown }),
    compute(C.markdownExtensions, { markdown }, extensions), compute(C.markdownRaw, { markdown }, raw),
    compute(C.markdownHeadingIds, { markdown }, headingIds),
  ).then(Converting.declareProfile({ name: "markdown", kind: "markdown", extensions, raw, headingIds }).responds({}))
    .then(Converting.declareProfile({ name: "verbatim", kind: "verbatim", extensions: [], raw: true, headingIds: false })),
);
const DeclareImagePolicy = reaction(({ file, images, widths, formats }) =>
  when(Configuring.load({ subject: file }).responds({ status: "accepted" })).where(
    Configuring._value({ subject: file, path: ["images"] }).is({ value: images }),
    compute(C.imageWidths, { images }, widths), compute(C.imageFormats, { images }, formats),
  ).then(Transcoding.configurePolicy({ widths, formats })),
);
const DeclareCollections = reaction(({ file, name, entry, selector, direction, hasSort, sort, hasCondition, condition }) =>
  when(Configuring.load({ subject: file }).responds({ status: "accepted" })).where(
    Configuring._entries({ subject: file, path: ["collections"] }).is({ key: name, value: entry }),
    compute(C.collectionSelector, { entry }, selector), compute(C.collectionDirection, { entry }, direction),
    compute(C.hasCollectionSort, { entry }, hasSort), compute(C.hasCollectionCondition, { entry }, hasCondition),
  ).then(
    where(is.among(hasSort, [true]), is.among(hasCondition, [true]), compute(C.collectionSort, { entry }, sort), compute(C.collectionCondition, { entry }, condition))
      .then(Cataloging.declare({ name, selector, direction, sort, condition })).named("sort-condition"),
    where(is.among(hasSort, [true]), is.among(hasCondition, [false]), compute(C.collectionSort, { entry }, sort))
      .then(Cataloging.declare({ name, selector, direction, sort, condition: null })).named("sort"),
    where(is.among(hasSort, [false]), is.among(hasCondition, [true]), compute(C.collectionCondition, { entry }, condition))
      .then(Cataloging.declare({ name, selector, direction, sort: null, condition })).named("condition"),
    where(is.among(hasSort, [false]), is.among(hasCondition, [false]))
      .then(Cataloging.declare({ name, selector, direction, sort: null, condition: null })).named("plain"),
  ),
);
const DeclareRedirects = reaction(({ file, from, value, to }) =>
  when(Configuring.load({ subject: file }).responds({ status: "accepted" })).where(
    Configuring._entries({ subject: file, path: ["deploy", "redirects"] }).is({ key: from, value }),
    compute(C.asTextValue, { value }, to),
  ).then(Redirecting.declare({ from, to })),
);
const DeclarePaginationSeries = reaction(({ file, name, entry, perPage, routePattern }) =>
  when(Configuring.load({ subject: file }).responds({ status: "accepted" })).where(
    Configuring._entries({ subject: file, path: ["deploy", "pagination"] }).is({ key: name, value: entry }),
    compute(C.paginationPerPage, { entry }, perPage), compute(C.paginationField, { entry, key: "route" }, routePattern),
  ).then(Paginating.declare({ name, perPage, routePattern })),
);

const DiagnoseMarkdownProfileFailures = reaction(({ file, keys, code, detail, line, column }) =>
  when(Converting.declareProfile({}).responds({ status: "invalid", code, detail })).where(
    AcceptedConfigFile({}).is({ file }),
    compute(C.domainPolicyFailurePath, { section: "markdown", entryKey: "", code }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "configuration", severity: "error", source: "site.yaml", code, message: detail, line, column })),
);
const DiagnoseImagePolicyFailures = reaction(({ file, keys, code, detail, line, column }) =>
  when(Transcoding.configurePolicy({}).responds({ status: "invalid", code, detail })).where(
    AcceptedConfigFile({}).is({ file }),
    compute(C.domainPolicyFailurePath, { section: "images", entryKey: "", code }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "configuration", severity: "error", source: "site.yaml", code, message: detail, line, column })),
);
const DiagnoseCollectionFailures = reaction(({ file, keys, code, detail, line, column, entryKey }) =>
  when(Cataloging.declare({ name: entryKey }).responds({ status: "invalid", code, detail })).where(
    AcceptedConfigFile({}).is({ file }),
    compute(C.domainPolicyFailurePath, { section: "collections", entryKey: entryKey, code }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "configuration", severity: "error", source: "site.yaml", code, message: detail, line, column })),
);
const DiagnoseRedirectFailures = reaction(({ file, keys, code, detail, line, column, entryKey }) =>
  when(Redirecting.declare({ from: entryKey }).responds({ status: "invalid", code, detail })).where(
    AcceptedConfigFile({}).is({ file }),
    compute(C.domainPolicyFailurePath, { section: "deploy.redirects", entryKey: entryKey, code }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "configuration", severity: "error", source: "site.yaml", code, message: detail, line, column })),
);
const DiagnosePaginationFailures = reaction(({ file, keys, code, detail, line, column, entryKey }) =>
  when(Paginating.declare({ name: entryKey }).responds({ status: "invalid", code, detail })).where(
    AcceptedConfigFile({}).is({ file }),
    compute(C.domainPolicyFailurePath, { section: "deploy.pagination", entryKey: entryKey, code }, keys),
    Configuring._location({ subject: file, path: keys }).is({ line, column }),
  ).then(Diagnosing.report({ scope: "configuration", severity: "error", source: "site.yaml", code, message: detail, line, column })),
);
export const configuration = {
  SettingsDocument, AcceptedConfigFile, SiteSettings, ConfiguredPaths, ConfiguredMarkdown, ConfiguredDeploy, SiteUrl, AbsoluteSiteUrl,
  DiagnoseLoadedConfigurationProblems, DeclareMarkdownProfiles, DeclareImagePolicy, DeclareCollections, DeclareRedirects, DeclarePaginationSeries,
  DiagnoseMarkdownProfileFailures, DiagnoseImagePolicyFailures, DiagnoseCollectionFailures, DiagnoseRedirectFailures, DiagnosePaginationFailures,
};
