import { compute, form, former, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";
import { AbsoluteSiteUrl, SiteSettings } from "./configuration.ts";
import { AuthoredRoutedPage, authoredPageByOwner, authoredPageBySubject } from "./sources.ts";
import { RouteOwnerLabel } from "./route-owner-label.ts";

const { Cataloging, Converting, Diagnosing, DocumentParsing, Filing, Layering, Manifesting, Referencing, Routing, Templating } = K;
export const PageRenderingSelection = view("rendering selection for (file)", ({ file }, { profileName, templateName }, { path, data, valid }) => where(
  Filing._file({ file }).is({ path }), Layering._resolved({ subject: file }).is({ values: data }),
  compute(C.pageSelectionValid, { path, data }, valid), is.among(valid, [true]),
  compute(C.selectPageProfile, { path, data }, profileName), compute(C.selectPageTemplate, { data }, templateName),
)).optional();
const InvalidPageSelection = view("invalid rendering selection for (file)", ({ file }, { code, detail }, { path, data, valid }) => where(
  Filing._file({ file }).is({ path }), Layering._resolved({ subject: file }).is({ values: data }),
  compute(C.pageSelectionValid, { path, data }, valid), is.among(valid, [false]),
  compute(C.pageSelectionError, { path, data }, code), compute(C.pageSelectionErrorDetail, { path, data }, detail),
)).optional();

const PageBodyRenderContext = former("body Liquid context for (file)", ({ file }, { site, collections, path, data, url, canonicalUrl, owner }) => where(
  SiteSettings({}).is({ site }), Cataloging._record({}).is({ catalogs: collections }),
  Filing._file({ file }).is({ path }), Layering._resolved({ subject: file }).is({ values: data }),
  compute(C.routeOwnerForFile, { file }, owner), Routing._address({ owner }).is({ address: url }),
  whether(AbsoluteSiteUrl({ address: url }).is({ url: canonicalUrl })),
).form({ site, collections, page: form({ data, url, canonicalUrl, source: form({ path }) }) }));

const PageLayoutRenderContext = former("layout Liquid context for (file)", ({ file }, { site, collections, path, data, url, canonicalUrl, owner, subject, content }) => where(
  SiteSettings({}).is({ site }), Cataloging._record({}).is({ catalogs: collections }),
  Filing._file({ file }).is({ path }), Layering._resolved({ subject: file }).is({ values: data }),
  compute(C.routeOwnerForFile, { file }, owner), Routing._address({ owner }).is({ address: url }),
  whether(AbsoluteSiteUrl({ address: url }).is({ url: canonicalUrl })),
  compute(C.pageSubjectForFile, { file }, subject), Referencing._finished({ subject, part: "body" }).is({ text: content }),
).form({ site, collections, page: form({ data, url, canonicalUrl, source: form({ path }), content }) }));

const OpenManifestBeginsPageAttempts = reaction(({ owner }) =>
  when(Manifesting.open({}).responds({})).where(AuthoredRoutedPage({}).is({ owner })).then(Manifesting.beginAttempt({ producer: owner })),
);
const BegunPageAttemptsFillBodies = reaction(({ producer, file, body, path, bodyLine, subject, trusted, root, matches }) =>
  when(Manifesting.beginAttempt({ producer }).responds({})).where(
    ...authoredPageByOwner({ root, matches, file, path, owner: producer }, { body, bodyLine }), PageRenderingSelection({ file }),
    compute(C.pageSubjectForFile, { file }, subject), compute(C.trustedBodyPaths, {}, trusted),
  ).then(Templating.evaluateSource({ subject, part: "body", source: body, sourceName: path, sourceLine: bodyLine, context: PageBodyRenderContext({ file }) as unknown as Parameters<typeof Templating.evaluateSource>[0]["context"], trusted })),
);
const InvalidPageSelectionsDiagnoseAndAbort = reaction(({ producer, file, path, code, detail, attempt, state, root, matches }) =>
  when(Manifesting.beginAttempt({ producer }).responds({})).where(
    ...authoredPageByOwner({ root, matches, file, path, owner: producer }), InvalidPageSelection({ file }).is({ code, detail }),
  ).then(Diagnosing.report({ scope: "rendering", severity: "error", source: path, code, message: detail }).responds({}))
   .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const FilledBodiesConvert = reaction(({ subject, file, producer, source, profileName, profile, root, matches, path }) =>
  when(Templating.evaluateSource({ subject, part: "body" }).responds({ status: "rendered", output: source })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }), Manifesting._openFor({ producer }),
    PageRenderingSelection({ file }).is({ profileName }), Converting._profile({ name: profileName }).is({ profile }),
  ).then(Converting.convert({ subject: file, part: "body", profile, source })),
);
const MissingBodyProfilesDiagnoseAndAbort = reaction(({ subject, file, producer, path, profileName, attempt, state, root, matches }) =>
  when(Templating.evaluateSource({ subject, part: "body" }).responds({ status: "rendered" })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }),
    PageRenderingSelection({ file }).is({ profileName }), no(Converting._profile({ name: profileName })),
  ).then(Diagnosing.report({ scope: "rendering", severity: "error", source: path, code: "PROFILE_NOT_FOUND", message: "The selected rendering profile is not defined." }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const ConvertedBodiesScan = reaction(({ file, producer, text, subject }) =>
  when(Converting.convert({ subject: file, part: "body" }).responds({ status: "converted", output: text })).where(
    compute(C.routeOwnerForFile, { file }, producer), Manifesting._openFor({ producer }), compute(C.pageSubjectForFile, { file }, subject),
  ).then(Referencing.scan({ subject, part: "body", text })),
);

const SettledBodyScansRenderLayouts = reaction(({ subject, file, producer, templateName, template, trusted, root, matches, path }) =>
  when(Referencing.scan({ subject, part: "body" }).responds({ completed: true })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }), Manifesting._openFor({ producer }),
    PageRenderingSelection({ file }).is({ templateName }), Templating._template({ name: templateName }).is({ template }),
    compute(C.trustedLayoutPaths, {}, trusted),
  ).then(Templating.evaluateTemplate({ template, subject, part: "layout", context: PageLayoutRenderContext({ file }) as unknown as Parameters<typeof Templating.evaluateTemplate>[0]["context"], trusted })),
);
const MissingBodyScansLayoutsDiagnoseAndAbort = reaction(({ subject, file, producer, path, templateName, attempt, state, root, matches }) =>
  when(Referencing.scan({ subject, part: "body" }).responds({ completed: true })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }),
    PageRenderingSelection({ file }).is({ templateName }), no(Templating._template({ name: templateName })),
  ).then(Diagnosing.report({ scope: "rendering", severity: "error", source: path, code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined." }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const SettledLayoutScansStagePages = reaction(({ subject, file, producer, address, path, claim, text, attempt, root, matches, sourcePath }) =>
  when(Referencing.scan({ subject, part: "layout" }).responds({ completed: true })).where(
    ...authoredPageBySubject({ root, file, path: sourcePath, matches, owner: producer, subject, address }), Manifesting._openFor({ producer }).is({ attempt }),
    Referencing._finished({ subject, part: "layout" }).is({ text }), compute(C.addressOutputPath, { address }, path),
    compute(C.artifactClaimForOwner, { owner: producer }, claim),
  ).then(Manifesting.intend({ producer, claim, path, content: text, medium: "text/html", attempt })),
);

const ResolvedBodyScansRenderLayouts = reaction(({ subject, file, producer, templateName, template, trusted, root, matches, path }) =>
  when(Referencing.resolve({}).responds({ status: "resolved", subject, part: "body", completed: true })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }), Manifesting._openFor({ producer }),
    PageRenderingSelection({ file }).is({ templateName }), Templating._template({ name: templateName }).is({ template }),
    compute(C.trustedLayoutPaths, {}, trusted),
  ).then(Templating.evaluateTemplate({ template, subject, part: "layout", context: PageLayoutRenderContext({ file }) as unknown as Parameters<typeof Templating.evaluateTemplate>[0]["context"], trusted })),
);
const MissingResolvedLayoutsDiagnoseAndAbort = reaction(({ subject, file, producer, path, templateName, attempt, state, root, matches }) =>
  when(Referencing.resolve({}).responds({ status: "resolved", subject, part: "body", completed: true })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }),
    PageRenderingSelection({ file }).is({ templateName }), no(Templating._template({ name: templateName })),
  ).then(Diagnosing.report({ scope: "rendering", severity: "error", source: path, code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined." }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const ResolvedLayoutScansStagePages = reaction(({ subject, file, producer, address, path, claim, text, attempt, root, matches, sourcePath }) =>
  when(Referencing.resolve({}).responds({ status: "resolved", subject, part: "layout", completed: true })).where(
    ...authoredPageBySubject({ root, file, path: sourcePath, matches, owner: producer, subject, address }), Manifesting._openFor({ producer }).is({ attempt }),
    Referencing._finished({ subject, part: "layout" }).is({ text }), compute(C.addressOutputPath, { address }, path),
    compute(C.artifactClaimForOwner, { owner: producer }, claim),
  ).then(Manifesting.intend({ producer, claim, path, content: text, medium: "text/html", attempt })),
);

const RenderedLayoutsScan = reaction(({ subject, text }) =>
  when(Templating.evaluateTemplate({ subject, part: "layout" }).responds({ status: "rendered", output: text }))
    .then(Referencing.scan({ subject, part: "layout", text })),
);
const StagedPageHtmlCommitsAttempt = reaction(({ producer, claim, path, attempt, address, root, file, sourcePath, matches }) =>
  when(Manifesting.intend({ producer, claim, path, attempt }).responds({ status: "staged" })).where(
    compute(C.artifactClaimForOwner, { owner: producer }, claim), Manifesting._openFor({ producer }).is({ attempt }),
    ...authoredPageByOwner({ root, matches, file, path: sourcePath, owner: producer, address }),
    compute(C.addressOutputPath, { address }, path),
  ).then(Manifesting.commitAttempt({ producer, attempt })),
);

const DiagnoseAndAbortBodyTemplateFailures = reaction(({ file, producer, path, attempt, state, code, message, subject, reported, source, line, column }) =>
  when(Templating.evaluateSource({ subject, part: "body" }).responds({ status: "failed", code, message, source: reported, line, column })).where(
    AuthoredRoutedPage({}).is({ file, path }),
    compute(C.pageSubjectForFile, { file }, subject), compute(C.fallbackDiagnosticSource, { reported, fallback: path }, source),
  ).then(Diagnosing.report({ scope: path, severity: "error", source, code, message, line, column }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseAndAbortLayoutTemplateFailures = reaction(({ file, producer, path, attempt, state, code, message, subject, reported, source, line, column }) =>
  when(Templating.evaluateTemplate({ subject, part: "layout" }).responds({ status: "failed", code, message, source: reported, line, column })).where(
    AuthoredRoutedPage({}).is({ file, path }),
    compute(C.pageSubjectForFile, { file }, subject), compute(C.fallbackDiagnosticSource, { reported, fallback: path }, source),
  ).then(Diagnosing.report({ scope: path, severity: "error", source, code, message, line, column }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseAndAbortBodyConversionFailures = reaction(({ file, producer, path, attempt, state, code, message }) =>
  when(Converting.convert({ subject: file, part: "body" }).responds({ status: "failed", code, detail: message })).where(
    AuthoredRoutedPage({}).is({ file, path }),
  ).then(Diagnosing.report({ scope: "rendering", severity: "error", source: path, code, message }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }),
      is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseAndAbortPageManifestFailures = reaction(({ producer, path, artifact, attempt, state, code, message, status, diagnostic, other, label }) =>
  when(Manifesting.intend({ producer, path: artifact }).responds({ status, code, detail: message })).where(
    is.among(status, ["contested", "invalid"]), AuthoredRoutedPage({}).is({ owner: producer, path }),
  ).then(Diagnosing.report({ scope: artifact, severity: "error", source: path, code, message }).responds({ diagnostic }))
    .then(
      where(AuthoredRoutedPage({}).is({ path, owner: producer }), Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"]))
        .then(Manifesting.abortAttempt({ producer, attempt })).named("abort"),
      where(is.among(code, ["PATH_CONTESTED"]), Manifesting._producers({ path: artifact }).is({ producer: other }),
        no(AuthoredRoutedPage({}).is({ path, owner: other })), RouteOwnerLabel({ owner: other }).is({ label }))
        .then(Diagnosing.addRelatedLocation({ diagnostic, source: label, note: "Competing output producer" })).named("related"),
    ),
);

export const rendering = {
  PageRenderingSelection, InvalidPageSelection, PageBodyRenderContext, PageLayoutRenderContext,
  OpenManifestBeginsPageAttempts, BegunPageAttemptsFillBodies, InvalidPageSelectionsDiagnoseAndAbort,
  FilledBodiesConvert, MissingBodyProfilesDiagnoseAndAbort, ConvertedBodiesScan, RenderedLayoutsScan,
  StagedPageHtmlCommitsAttempt,
  SettledBodyScansRenderLayouts,
  MissingBodyScansLayoutsDiagnoseAndAbort,
  SettledLayoutScansStagePages,
  ResolvedBodyScansRenderLayouts,
  MissingResolvedLayoutsDiagnoseAndAbort,
  ResolvedLayoutScansStagePages,
  DiagnoseAndAbortBodyTemplateFailures,
  DiagnoseAndAbortLayoutTemplateFailures,
  DiagnoseAndAbortBodyConversionFailures,
  DiagnoseAndAbortPageManifestFailures,
};
