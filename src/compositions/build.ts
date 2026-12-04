import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { faulted } from "@mit-sdg/sync-engine/advanced";
import { compute, count, each, earlier, form, former, is, no, reaction, refused, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";
import { UnrecordedMissingAbsoluteReference } from "./assets.ts";
import { AcceptedConfigFile, ConfiguredDeploy, ConfiguredMarkdown, ConfiguredPaths, SettingsDocument, SiteSettings } from "./configuration.ts";
import { PageRenderingSelection } from "./rendering.ts";
import { RouteOwnerLabel } from "./route-owner-label.ts";
import { AuthoredRoutedPage, ContentDocumentFile, PublishedContentDocument } from "./sources.ts";

const { Cataloging, Configuring, Converting, DeliveryArbitration, Diagnosing, DocumentParsing, Filing, Installing, Layering,
  Locating, Manifesting, Paginating, Redirecting, Referencing, Routing, Templating, Transcoding } = K;

const PublicationPlace = view("publication place", (_input, { place, destination, contained, resolved }) => where(
  Locating._named({ name: "publication" }).is({ place }), Locating._place({ place }).is({ real: destination, contained, resolved }),
)).optional();

const OverlappingStagingPair = view("overlapping staging pair", (_input, { place, other, path, otherPath }) => [
  where(Locating._named({ name: "settings" }).is({ place }), Locating._named({ name: "content" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "settings" }).is({ place }), Locating._named({ name: "templates" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "settings" }).is({ place }), Locating._named({ name: "public" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "settings" }).is({ place }), PublicationPlace({}).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "content" }).is({ place }), Locating._named({ name: "templates" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "content" }).is({ place }), Locating._named({ name: "public" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "content" }).is({ place }), PublicationPlace({}).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "templates" }).is({ place }), Locating._named({ name: "public" }).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "templates" }).is({ place }), PublicationPlace({}).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
  where(Locating._named({ name: "public" }).is({ place }), PublicationPlace({}).is({ place: other }),
    Locating._overlapping({ place, other }).is({ overlapping: true }), Locating._place({ place }).is({ path }), Locating._place({ place: other }).is({ path: otherPath })),
]).many();

const UndeclaredDomainPolicy = view("accepted configuration has undeclared policy", (_input, _output, { file, name }) => [
  where(AcceptedConfigFile({}).is({ file }), Configuring._entries({ subject: file, path: ["collections"] }).is({ key: name }), no(Cataloging._named({ name }))),
  where(AcceptedConfigFile({}).is({ file }), Configuring._entries({ subject: file, path: ["deploy", "redirects"] }).is({ key: name }), no(Redirecting._redirect({ from: name }))),
  where(AcceptedConfigFile({}).is({ file }), Configuring._entries({ subject: file, path: ["deploy", "pagination"] }).is({ key: name }), no(Paginating._series({ name }))),
]).holds();
const ConfigurationComplete = view("configuration is complete", (_input, _output, { place, file }) => where(
  Locating._base({}), Locating._named({ name: "settings" }).is({ place }), Locating._place({ place }).is({ contained: true, resolved: true }),
  AcceptedConfigFile({}).is({ file }), Filing._text({ file }), Diagnosing._clean({}).is({ clean: true }),
  Converting._profile({ name: "markdown" }), Converting._profile({ name: "verbatim" }), Transcoding._policy({}), no(UndeclaredDomainPolicy({})),
)).holds();
const SourcesRootsReady = view("source roots are ready with publication (publishing)", ({ publishing }, _output, { settings, content, templates, publicPlace }) => [
  where(is.among(publishing, [true]), PublicationPlace({}),
  Locating._named({ name: "settings" }).is({ place: settings }), Locating._place({ place: settings }).is({ contained: true, resolved: true }),
  Locating._named({ name: "content" }).is({ place: content }), Locating._place({ place: content }).is({ contained: true, resolved: true }),
  Locating._named({ name: "templates" }).is({ place: templates }), Locating._place({ place: templates }).is({ contained: true, resolved: true }),
  Locating._named({ name: "public" }).is({ place: publicPlace }), Locating._place({ place: publicPlace }).is({ contained: true, resolved: true }),
  no(OverlappingStagingPair({})),
  Filing._named({ name: "content" }), Filing._named({ name: "templates" }), Filing._named({ name: "public" }),),
  where(is.among(publishing, [false]),
  Locating._named({ name: "settings" }).is({ place: settings }), Locating._place({ place: settings }).is({ contained: true, resolved: true }),
  Locating._named({ name: "content" }).is({ place: content }), Locating._place({ place: content }).is({ contained: true, resolved: true }),
  Locating._named({ name: "templates" }).is({ place: templates }), Locating._place({ place: templates }).is({ contained: true, resolved: true }),
  Locating._named({ name: "public" }).is({ place: publicPlace }), Locating._place({ place: publicPlace }).is({ contained: true, resolved: true }),
  no(OverlappingStagingPair({})),
  Filing._named({ name: "content" }), Filing._named({ name: "templates" }), Filing._named({ name: "public" }),),
]).holds();
const IncompleteSourceOutcome = view("a required source outcome is missing", (_input, _output, { file, root, path, owner, body, markdown, separator, hasExcerpt, catalog }) => [
  where(Filing._named({ name: "templates" }).is({ root }), Filing._under({ root, prefix: "" }).is({ path }), no(Templating._template({ name: path }))),
  where(ContentDocumentFile({}).is({ file }), no(DocumentParsing._document({ subject: file }))),
  where(ContentDocumentFile({}).is({ file }), no(Layering._present({ subject: file }))),
  where(PublishedContentDocument({}).is({ owner }), no(Routing._address({ owner }))),
  where(AuthoredRoutedPage({}).is({ file, body }), ConfiguredMarkdown({}).is({ markdown }), compute(C.excerptSeparator, { markdown }, separator),
    compute(C.hasRawExcerpt, { body, separator }, hasExcerpt), is.among(hasExcerpt, [true]), no(Converting._for({ subject: file, part: "excerpt" }))),
  where(PublishedContentDocument({}).is({ file }), Cataloging._catalogs({}).is({ catalog }), no(Cataloging._evaluated({ catalog, item: file }))),
]).holds();
const SourcesIndexComplete = view("sources and indexes are complete with publication (publishing)", ({ publishing }) => where(SourcesRootsReady({ publishing }), no(IncompleteSourceOutcome({})))).holds();
const IncompleteRenderOutcome = view("a required render outcome is missing", (_input, _output, {
  root, file, path, digest, producer, claim, subject, address, redirect, page, series, deploy, enabled, node,
}) => [
  where(Filing._named({ name: "public" }).is({ root }), Filing._under({ root, prefix: "" }).is({ file, path, digest }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForOwner, { owner: producer }, claim), no(Manifesting._claim({ producer, claim, path }).is({ digest }))),
  where(AuthoredRoutedPage({}).is({ file }), compute(C.pageSubjectForFile, { file }, subject), no(Referencing._finished({ subject, part: "layout" }))),
  where(AuthoredRoutedPage({}).is({ owner: producer, address }), compute(C.addressOutputPath, { address }, path),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), no(Manifesting._claim({ producer, claim, path }))),
  where(Redirecting._all({}).is({ redirect, from: address }), compute(C.routeOwnerForRedirect, { redirect }, producer), no(Routing._owner({ address }).is({ owner: producer }))),
  where(Redirecting._all({}).is({ redirect, from: address }), compute(C.routeOwnerForRedirect, { redirect }, producer),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), compute(C.addressOutputPath, { address }, path), no(Manifesting._claim({ producer, claim, path }))),
  where(Paginating._allSeries({}).is({ paginated: false })),
  where(Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page, address }),
    compute(C.routeOwnerForPage, { page }, producer), no(Routing._owner({ address }).is({ owner: producer }))),
  where(Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page }),
    compute(C.pageSubjectForPage, { page }, subject), no(Referencing._finished({ subject, part: "layout" }))),
  where(Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page, address }),
    compute(C.routeOwnerForPage, { page }, producer), compute(C.artifactClaimForOwner, { owner: producer }, claim),
    compute(C.addressOutputPath, { address }, path), no(Manifesting._claim({ producer, claim, path }))),
  where(ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "requireNotFound" }, enabled), is.among(enabled, [true]),
    no(AuthoredRoutedPage({}).is({ address: "/404.html" }))),
  where(ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "nojekyll" }, enabled), is.among(enabled, [true]),
    AcceptedConfigFile({}).is({ file }), Configuring._node({ subject: file, path: ["deploy", "nojekyll"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim), no(Manifesting._claim({ producer, claim, path: ".nojekyll" }))),
  where(ConfiguredDeploy({}).is({ deploy }), compute(C.hasConfiguredFeed, { deploy }, enabled), is.among(enabled, [true]),
    AcceptedConfigFile({}).is({ file }), Configuring._node({ subject: file, path: ["deploy", "feed"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim), compute(C.feedField, { deploy, key: "path" }, path),
    no(Manifesting._claim({ producer, claim, path }))),
]).holds();
const RenderOutputsComplete = view("render outputs are complete", () => where(no(Manifesting._open({})), no(IncompleteRenderOutcome({})))).holds();
export const RenderGateReady = view("render gate is ready", () => where(Manifesting._phase({}).is({ phase: "OPEN" }), RenderOutputsComplete({}))).holds();
const IncompletePublicationOutcome = view("a required publication outcome is missing", (_input, _output, { producer, address, claim, path, file, node, deploy, enabled }) => [
  where(Routing._claims({}).is({ owner: producer, address }), compute(C.addressOutputPath, { address }, path),
    compute(C.artifactClaimForOwner, { owner: producer }, claim), no(Manifesting._claim({ producer, claim, path }))),
  where(ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "sitemap" }, enabled), is.among(enabled, [true]),
    AcceptedConfigFile({}).is({ file }), Configuring._node({ subject: file, path: ["deploy", "sitemap"] }).is({ node }),
    compute(C.routeOwnerForFile, { file }, producer), compute(C.artifactClaimForNode, { node }, claim), no(Manifesting._claim({ producer, claim, path: "sitemap.xml" }))),
]).holds();
const PublicationGateReady = view("publication gate is ready", () => where(
  Manifesting._phase({}).is({ phase: "SEALED" }), Diagnosing._clean({}).is({ clean: true }),
  ConfigurationComplete({}), SourcesRootsReady({ publishing: true }), SourcesIndexComplete({ publishing: true }), RenderOutputsComplete({}), Installing._destination({}),
  no(IncompletePublicationOutcome({})), no(Referencing._allUnanswered({ part: "layout" })), no(UnrecordedMissingAbsoluteReference({})),
)).holds();
const InstallableTree = former("sealed installation tree", (_input, { path, content }) =>
  each(Manifesting._entries({}).is({ path, content })).form({ path, content }),
);

const InspectionOwner = view("inspection owner for (target)", ({ target }, { owner }, { root, file }) => [
  where(Routing._owner({ address: target }).is({ owner })),
  where(no(Routing._owner({ address: target })), Filing._named({ name: "content" }).is({ root }), Filing._at({ root, path: target }).is({ file }),
    DocumentParsing._document({ subject: file }), compute(C.routeOwnerForFile, { file }, owner)),
]).optional();
const InspectionInput = view("input to (owner)", ({ owner }, { input }, { file, subject }) => [
  where(RouteOwnerLabel({ owner }), AcceptedConfigFile({}).is({ file }), Filing._file({ file }).is({ path: input })),
  where(AuthoredRoutedPage({}).is({ owner, path: input })),
  where(AuthoredRoutedPage({}).is({ owner, file }), compute(C.pageSubjectForFile, { file }, subject),
    Templating._subjectTree({ subject, part: "layout" }).is({ used: input })),
  where(AuthoredRoutedPage({}).is({ owner, file }), compute(C.pageSubjectForFile, { file }, subject),
    Templating._subjectTree({ subject, part: "body" }).is({ used: input })),
]).many();

const SiteInspection = former("site inspection for (owner)", ({ owner }, {
  route, file, root, input, path, digest, name, template, used, layer, rank, values, leaf, number, state, subject, body, layout,
  conversion, profile, catalog, index, claim, medium, address, claimant, ownerLabel,
  diagnostic, severity, code, message, source, line, column, relatedSource, relatedLine, relatedColumn, note,
}) => {
  const authored = (...extra: Exclude<Parameters<typeof where>[number], ReturnType<typeof count>>[]) => each(Filing._files({}).is({ file, root, path })).where(
    Filing._root({ root }).is({ name: "content" }), compute(C.routeOwnerForFile, { file }, owner), ...extra,
  );
  return form({
    route: where(whether(Routing._address({ owner }).is({ address: route }))).form({ address: route }),
    source: form({ path: authored().first(path), digest: authored(Filing._file({ file }).is({ digest })).first(digest) }),
    template: form({
      name: authored(PageRenderingSelection({ file }).is({ templateName: name })).first(name),
      digest: authored(PageRenderingSelection({ file }).is({ templateName: name }), Templating._template({ name }).is({ digest })).first(digest),
      tree: authored(PageRenderingSelection({ file }).is({ templateName: name }), Templating._template({ name }).is({ template }),
        Templating._tree({ template }).is({ used })).distinct(used),
    }),
    layers: authored(Layering._layers({ subject: file }).is({ layer, rank, values })).form({ layer, rank, values }),
    origins: authored(Layering._leafOrigins({ subject: file }).is({ path: leaf, rank, layer })).form({ path: leaf, rank, layer }),
    rendering: where(whether(Manifesting._latestAttempt({ producer: owner }).is({ attempt: number, state }))).form({
      attempt: number, state,
      body: authored(compute(C.pageSubjectForFile, { file }, subject), Referencing._finished({ subject, part: "body" }).is({ text: body })).first(body),
      layout: authored(compute(C.pageSubjectForFile, { file }, subject), Referencing._finished({ subject, part: "layout" }).is({ text: layout })).first(layout),
    }),
    renderings: authored(Converting._for({ subject: file, part: "body" }).is({ conversion, profile, digest })).form({ conversion, profile, digest }),
    memberships: authored(Cataloging._membership({ item: file }).is({ catalog, name }),
      Cataloging._position({ catalog, item: file }).is({ index })).form({ collection: catalog, name, index }),
    dependencies: form({ state: "observed", reason: null, inputs: each(InspectionInput({ owner }).is({ input })).form({ input }) }),
    outputs: each(Manifesting._byProducer({ producer: owner }).is({ path, claim, digest, medium })).form({ path, claim, digest, medium }),
    claims: each(Routing._claims({}).is({ owner: claimant, address })).where(RouteOwnerLabel({ owner: claimant }).is({ label: ownerLabel })).form({ owner: ownerLabel, address }),
    diagnostics: each(Diagnosing._all({}).is({ diagnostic, severity, code, message, source, line, column })).form({
      severity, code, message, source, line, column,
      related: each(Diagnosing._related({ diagnostic }).is({ source: relatedSource, line: relatedLine, column: relatedColumn, note }))
        .form({ source: relatedSource, line: relatedLine, column: relatedColumn, note }),
    }),
  });
});

const SiteBuildSummary = former("site build summary", (_input, {
  file, site, paths, deploy, markdown, extensions, raw, headingIds, separator, widths, formats,
  rank, entry, match, values, name, selector, direction, sort, condition, destination, text, severity, code, message, source, line, column, owner, inputFile,
}) => where(
  whether(Installing._destination({}).is({ destination })), whether(AcceptedConfigFile({}).is({ file })),
  Diagnosing._rendered({}).is({ text }),
).form({
  pages: each(Routing._claims({}).is({ owner })).count(), files: each(Filing._files({}).is({ file: inputFile })).count(), destination, diagnosis: form({ text }),
  policy: where(
    whether(Configuring._value({ subject: file, path: ["site"] }).is({ value: site })),
    whether(Configuring._value({ subject: file, path: ["paths"] }).is({ value: paths })),
    whether(Configuring._value({ subject: file, path: ["deploy"] }).is({ value: deploy })),
    whether(Configuring._value({ subject: file, path: ["markdown"] }).is({ value: markdown })),
    compute(C.excerptSeparator, { markdown }, separator),
    whether(Converting._profile({ name: "markdown" }).is({ extensions, raw, headingIds })),
    whether(Transcoding._policy({}).is({ widths, formats })),
  ).form({
    site, paths, deploy,
    defaults: each(Configuring._items({ subject: file, path: ["defaults"] }).is({ index: rank, value: entry })).where(
      compute(C.defaultRuleMatch, { entry }, match), compute(C.defaultRuleValues, { entry }, values),
    ).form({ index: rank, match, values }),
    collections: each(Cataloging._catalogs({}).is({ name, selector, direction, sort, condition })).form({ name, match: selector, direction, sort, condition }),
    markdown: form({ extensions, raw, headingIds, excerptSeparator: separator }), images: form({ widths, formats }),
  }),
  diagnostics: each(Diagnosing._all({}).is({ severity, code, message, source, line, column })).form({ severity, code, message, source, line, column }),
}));
const ReadSiteSummary = endpoint("/site/summary", () => receive({}).then(respond({ summary: SiteBuildSummary({}) })));

const BuildRefusalsInterruptDelivery = reaction(({ delivery }) =>
  when(refused({})).where(DeliveryArbitration._active({}).is({ delivery, interrupted: false }))
    .then(DeliveryArbitration.interrupt({ delivery })),
);
const BuildFaultsInterruptDelivery = reaction(({ delivery }) =>
  when(faulted({})).where(DeliveryArbitration._active({}).is({ delivery, interrupted: false }))
    .then(DeliveryArbitration.interrupt({ delivery })),
);
const DiagnoseEstablishBaseProblems = reaction(({ requested, code, detail }) =>
  when(Locating.establishBase({ path: requested }).responds({ status: "problem", code, detail }))
    .then(Diagnosing.report({ scope: "project-staging", severity: "error", code, message: detail, source: requested })),
);
const DiagnoseInspectLocationProblems = reaction(({ requested, code, detail }) =>
  when(Locating.inspectLocation({ path: requested }).responds({ status: "problem", code, detail }))
    .where(is.among(code, ["LOCATION_UNRESOLVABLE"])).then(Diagnosing.report({ scope: "project-staging", severity: "error", code, message: detail, source: requested })),
);
const DiagnoseSettingsLoadProblems = reaction(({ code, detail }) =>
  when(Filing.replaceTreeFromFile({}).responds({ status: "problem", code, detail }))
    .then(Diagnosing.report({ scope: "project-staging", severity: "error", code, message: detail, source: "site.yaml" })),
);
const DiagnoseSourceRootProblems = reaction(({ requested, code, detail }) =>
  when(Filing.replaceTreeFromDirectory({ name: requested }).responds({ status: "problem", code, detail }))
    .then(Diagnosing.report({ scope: "project-staging", severity: "error", code, message: detail, source: requested })),
);
const DiagnoseDestinationProblems = reaction(({ requested, code, detail }) =>
  when(Installing.configureDestination({ destination: requested }).responds({ status: "problem", code, detail }))
    .then(Diagnosing.report({ scope: "project-staging", severity: "error", code, message: detail, source: requested })),
);
const DiagnoseStagingBoundaryViolations = reaction(({ name, place, path, otherPath, contained, resolved }) =>
  when(Locating.inspectLocation({ name }).responds({ status: "admitted", place, path, contained, resolved })).then(
    where(is.among(name, ["settings", "content", "templates", "public", "output"]), is.among(contained, [false]))
      .then(Diagnosing.report({ scope: "project-staging", severity: "error", code: "OUTSIDE_PROJECT", message: "A configured place escapes the project.", source: path })).named("lexical"),
    where(is.among(name, ["settings", "content", "templates", "public"]), is.among(contained, [true]), is.among(resolved, [false]))
      .then(Diagnosing.report({ scope: "project-staging", severity: "error", code: "OUTSIDE_PROJECT", message: "A configured place resolves outside the project.", source: path })).named("resolved"),
    where(is.among(name, ["publication"]), DeliveryArbitration._active({}).is({ interrupted: false, purpose: "publish-configured" }), is.among(contained, [false]))
      .then(Diagnosing.report({ scope: "project-staging", severity: "error", code: "OUTSIDE_PROJECT", message: "The configured output escapes the project.", source: path })).named("publication-lexical"),
    where(is.among(name, ["publication"]), DeliveryArbitration._active({}).is({ interrupted: false, purpose: "publish-configured" }), is.among(contained, [true]), is.among(resolved, [false]))
      .then(Diagnosing.report({ scope: "project-staging", severity: "error", code: "OUTSIDE_PROJECT", message: "The configured output resolves outside the project.", source: path })).named("publication-resolved"),
    where(OverlappingStagingPair({}).is({ place, otherPath })).then(
      Diagnosing.report({ scope: "project-staging", severity: "error", code: "OVERLAPPING_LOCATIONS", message: "Project staging places overlap.", source: otherPath }),
    ).named("overlap-first"),
    where(OverlappingStagingPair({}).is({ other: place, path: otherPath })).then(
      Diagnosing.report({ scope: "project-staging", severity: "error", code: "OVERLAPPING_LOCATIONS", message: "Project staging places overlap.", source: otherPath }),
    ).named("overlap-second"),
  ),
);

function isBoundaryText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function validateBuildInput(payload: unknown): { ok: true } | { ok: false; detail: string } {
  if (payload === null || typeof payload !== "object" || !("directory" in payload) || !isBoundaryText(payload.directory)) {
    return { ok: false, detail: "A site build requires a text directory." };
  }
  if ("destination" in payload && payload.destination !== null && !isBoundaryText(payload.destination)) {
    return { ok: false, detail: "A site build destination must be text or null." };
  }
  return { ok: true };
}

function validateInspectionInput(payload: unknown): { ok: true } | { ok: false; detail: string } {
  if (payload === null || typeof payload !== "object" || !("directory" in payload) || !isBoundaryText(payload.directory) ||
    !("target" in payload) || !isBoundaryText(payload.target)) {
    return { ok: false, detail: "A site inspection requires a text directory and target." };
  }
  return { ok: true };
}

const RejectInvalidBuildDirectory = endpoint("/site/build", ({ directory, destination, directoryValid, argumentValid, absent }) =>
  receive({ directory, destination }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [false]),
  ).then(respond({ error: "INVALID_DIRECTORY" })),
  { input: { required: ["directory"], defaults: { destination: null } }, validators: { input: validateBuildInput } },
);

const RejectInvalidBuildDestination = endpoint("/site/build", ({ directory, destination, directoryValid, argumentValid, absent }) =>
  receive({ directory, destination }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [true]),
    compute(C.isAbsentDestination, { value: destination }, absent), is.among(absent, [false]),
    compute(C.isNonemptyBoundaryText, { value: destination }, argumentValid), is.among(argumentValid, [false]),
  ).then(respond({ error: "INVALID_DESTINATION" })),
);

const RejectInvalidInspectDirectory = endpoint("/site/inspect", ({ directory, target, directoryValid, argumentValid, absent }) =>
  receive({ directory, target }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [false]),
  ).then(respond({ error: "INVALID_DIRECTORY" })),
  { input: { required: ["directory", "target"] }, validators: { input: validateInspectionInput } },
);

const RejectInvalidInspectTarget = endpoint("/site/inspect", ({ directory, target, directoryValid, argumentValid, absent }) =>
  receive({ directory, target }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [true]),
    compute(C.isNonemptyBoundaryText, { value: target }, argumentValid), is.among(argumentValid, [false]),
  ).then(respond({ error: "INVALID_TARGET" })),
);

const BuildSiteAtConfiguredOutput = endpoint("/site/build", ({
  directory, destination, directoryValid, absent, written, replaced, kept, removed, code, detail,
}) =>
  receive({ directory, destination }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [true]),
    compute(C.isAbsentDestination, { value: destination }, absent), is.among(absent, [true]),
  ).then(DeliveryArbitration.begin({ purpose: "publish-configured" }).responds({}))
    .then(Locating.establishBase({ path: directory }).responds({}))
    .afterFlowSettles().where(no(DeliveryArbitration._active({}))).then(
    where(Installing._installation({}).is({ status: "installed", written, replaced, kept, removed }))
      .then(respond({ written, replaced, kept, removed, summary: SiteBuildSummary({}) })).named("installed"),
    where(Installing._installation({}).is({ status: "failed", code, detail }))
      .then(respond({ error: "INSTALLATION_FAILED", code, detail })).named("installation-failed"),
    where(Installing._installation({}).is({ status: "none" }), Diagnosing._clean({}).is({ clean: false }))
      .then(respond({ error: "BUILD_HAS_ERRORS" })).named("errors"),
    where(Installing._installation({}).is({ status: "none" }), Diagnosing._clean({}).is({ clean: true }))
      .then(respond({ error: "BUILD_INCOMPLETE" })).named("incomplete"),
    ),
);

const BuildSiteAtDestination = endpoint("/site/build", ({
  directory, destination, directoryValid, argumentValid, absent, written, replaced, kept, removed, code, detail,
}) =>
  receive({ directory, destination }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [true]),
    compute(C.isAbsentDestination, { value: destination }, absent), is.among(absent, [false]),
    compute(C.isNonemptyBoundaryText, { value: destination }, argumentValid), is.among(argumentValid, [true]),
  ).then(DeliveryArbitration.begin({ purpose: "publish-explicit" }).responds({}))
    .then(Locating.establishBase({ path: directory }).responds({}))
    .then(Locating.inspectLocation({ name: "publication", path: destination }).responds({}))
    .afterFlowSettles().where(no(DeliveryArbitration._active({}))).then(
    where(Installing._installation({}).is({ status: "installed", written, replaced, kept, removed }))
      .then(respond({ written, replaced, kept, removed, summary: SiteBuildSummary({}) })).named("installed"),
    where(Installing._installation({}).is({ status: "failed", code, detail }))
      .then(respond({ error: "INSTALLATION_FAILED", code, detail })).named("installation-failed"),
    where(Installing._installation({}).is({ status: "none" }), Diagnosing._clean({}).is({ clean: false }))
      .then(respond({ error: "BUILD_HAS_ERRORS" })).named("errors"),
    where(Installing._installation({}).is({ status: "none" }), Diagnosing._clean({}).is({ clean: true }))
      .then(respond({ error: "BUILD_INCOMPLETE" })).named("incomplete"),
    ),
);

const InspectSite = endpoint("/site/inspect", ({
  directory, target, directoryValid, argumentValid, owner, label,
}) =>
  receive({ directory, target }).where(
    compute(C.isNonemptyBoundaryText, { value: directory }, directoryValid), is.among(directoryValid, [true]),
    compute(C.isNonemptyBoundaryText, { value: target }, argumentValid), is.among(argumentValid, [true]),
  ).then(DeliveryArbitration.begin({ purpose: "inspect" }).responds({}))
    .then(Locating.establishBase({ path: directory }).responds({}))
    .afterFlowSettles().where(no(DeliveryArbitration._active({}))).then(
    where(InspectionOwner({ target }).is({ owner }), RouteOwnerLabel({ owner }).is({ label }))
      .then(respond({ owner: label, inspection: SiteInspection({ owner }) })).named("found"),
    where(no(InspectionOwner({ target })))
      .then(respond({ error: "INSPECTION_TARGET_NOT_FOUND" })).named("missing"),
    ),
);

const InspectSettingsLocation = reaction(() =>
  when(Locating.establishBase({}).responds({ status: "grounded" })).where(DeliveryArbitration._active({}).is({ interrupted: false }))
    .then(Locating.inspectLocation({ name: "settings", path: "site.yaml" })),
);
const StopAfterBaseProblem = reaction(({ delivery }) =>
  when(Locating.establishBase({}).responds({ status: "problem" })).where(DeliveryArbitration._active({}).is({ delivery, interrupted: false }))
    .then(DeliveryArbitration.settle({ delivery })),
);
const LoadSettingsFile = reaction(({ place, real }) =>
  when(Locating.inspectLocation({ name: "settings" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), Locating._named({ name: "settings" }).is({ place }),
    Locating._place({ place }).is({ contained: true, resolved: true, real }),
  ).then(Filing.replaceTreeFromFile({ name: "settings", source: real, path: "site.yaml" })),
);
const StopAfterSettingsInspection = reaction(({ place, delivery }) =>
  when(Locating.inspectLocation({ name: "settings" }).responds({})).where(DeliveryArbitration._active({}).is({ delivery, interrupted: false })).then(
    where(no(Locating._named({ name: "settings" }))).then(DeliveryArbitration.settle({ delivery })).named("absent"),
    where(Locating._named({ name: "settings" }).is({ place }), no(Locating._place({ place }).is({ contained: true, resolved: true })))
      .then(DeliveryArbitration.settle({ delivery })).named("escaping"),
  ),
);
const DecodeSettingsFile = reaction(({ file, source, schema }) =>
  when(Filing.replaceTreeFromFile({ name: "settings" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), SettingsDocument({}).is({ file, text: source }), compute(C.syncpressConfigSchema, {}, schema),
  ).then(Configuring.load({ subject: file, source, schema })),
);
const StopAfterSettingsLoad = reaction(({ status, delivery }) =>
  when(Filing.replaceTreeFromFile({ name: "settings" }).responds({ status })).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), no(SettingsDocument({})),
  ).then(
    where(is.among(status, ["loaded"]))
      .then(Diagnosing.report({ scope: "project-staging", severity: "error", source: "site.yaml", code: "INVALID_TEXT", message: "site.yaml is not valid UTF-8." }).responds({})).named("encoding"),
    where(is.among(status, ["problem"]), DeliveryArbitration._active({}).is({ delivery, interrupted: false }))
      .then(DeliveryArbitration.settle({ delivery })).named("load-problem"),
  ).then(where(is.among(status, ["loaded"]), DeliveryArbitration._active({}).is({ delivery, interrupted: false })).then(DeliveryArbitration.settle({ delivery }))),
);
const AdvanceFromConfiguration = reaction(({ paths, path }) =>
  when(Configuring.load({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ interrupted: false }), ConfigurationComplete({}), ConfiguredPaths({}).is({ paths }), compute(C.configuredPath, { paths, key: "content" }, path),
  ).then(Locating.inspectLocation({ name: "content", path })),
);
const StopFromConfiguration = reaction(({ delivery }) =>
  when(Configuring.load({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ delivery, interrupted: false }), no(ConfigurationComplete({})),
    no(Locating._named({ name: "content" })), no(Locating._named({ name: "templates" })), no(Locating._named({ name: "public" })),
  ).then(DeliveryArbitration.settle({ delivery })),
);
const InspectTemplatesRoot = reaction(({ paths, path }) =>
  when(Locating.inspectLocation({ name: "content" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false }),
    ConfiguredPaths({}).is({ paths }),
    compute(C.configuredPath, { paths, key: "templates" }, path),
  ).then(Locating.inspectLocation({ name: "templates", path })),
);
const InspectConfiguredPublication = reaction(({ paths, path }) =>
  when(Locating.inspectLocation({ name: "templates" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false, purpose: "publish-configured" }),
    ConfiguredPaths({}).is({ paths }),
    compute(C.configuredPath, { paths, key: "output" }, path),
  ).then(Locating.inspectLocation({ name: "publication", path })),
);
const InspectPublicRoot = reaction(({ paths, path, purpose }) =>
  when(Locating.inspectLocation({ name: "templates" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false, purpose }),
    is.among(purpose, ["inspect", "publish-explicit"]),
    ConfiguredPaths({}).is({ paths }),
    compute(C.configuredPath, { paths, key: "public" }, path),
  ).then(Locating.inspectLocation({ name: "public", path })),
);
const InspectPublicRootAfterPublication = reaction(({ paths, path }) =>
  when(Locating.inspectLocation({ name: "publication" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false, purpose: "publish-configured" }),
    earlier(Locating.inspectLocation, { name: "templates" }, {}),
    ConfiguredPaths({}).is({ paths }),
    compute(C.configuredPath, { paths, key: "public" }, path),
  ).then(Locating.inspectLocation({ name: "public", path })),
);
const LoadContentRoot = reaction(({ place, directory }) =>
  when(Locating.inspectLocation({ name: "public" }).responds({})).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), no(OverlappingStagingPair({})), Locating._named({ name: "content" }).is({ place }),
    Locating._place({ place }).is({ contained: true, resolved: true, real: directory }),
  ).then(Filing.replaceTreeFromDirectory({ name: "content", directory })),
);
const LoadTemplatesRoot = reaction(({ place, directory }) =>
  when(Filing.replaceTreeFromDirectory({ name: "content" }).responds({ status: "loaded" })).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), no(OverlappingStagingPair({})), Locating._named({ name: "templates" }).is({ place }),
    Locating._place({ place }).is({ contained: true, resolved: true, real: directory }),
  ).then(Filing.replaceTreeFromDirectory({ name: "templates", directory })),
);
const LoadPublicRoot = reaction(({ place, directory }) =>
  when(Filing.replaceTreeFromDirectory({ name: "templates" }).responds({ status: "loaded" })).where(
    DeliveryArbitration._active({}).is({ interrupted: false }), no(OverlappingStagingPair({})), Locating._named({ name: "public" }).is({ place }),
    Locating._place({ place }).is({ contained: true, resolved: true, real: directory }),
  ).then(Filing.replaceTreeFromDirectory({ name: "public", directory })),
);
const ConfigureBuildDestination = reaction(({ purpose, destination, prefix }) =>
  when(Filing.replaceTreeFromDirectory({ name: "public" }).responds({ status: "loaded" })).where(
    DeliveryArbitration._active({}).is({ interrupted: false, purpose }), no(OverlappingStagingPair({})),
  ).then(
    where(is.among(purpose, ["publish-configured"]), PublicationPlace({}).is({ destination, contained: true, resolved: true }),
      compute(C.publicationTransactionPrefix, { destination }, prefix))
      .then(Installing.configureDestination({ destination, prefix })).named("configured"),
    where(is.among(purpose, ["publish-explicit"]), PublicationPlace({}).is({ destination }),
      compute(C.publicationTransactionPrefix, { destination }, prefix))
      .then(Installing.configureDestination({ destination, prefix })).named("explicit"),
  ),
);
const AdvanceFromSources = reaction(({ purpose }) =>
  when(Locating.inspectLocation({ name: "public" }).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ purpose, interrupted: false }),
  ).then(
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), SourcesRootsReady({ publishing: true }), Installing._destination({}), SourcesIndexComplete({ publishing: true }))
      .then(Manifesting.open({})).named("indexed-build"),
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), SourcesRootsReady({ publishing: true }), Installing._destination({}), no(SourcesIndexComplete({ publishing: true })), Diagnosing._clean({}).is({ clean: false }))
      .then(Manifesting.open({})).named("build-errors"),
    where(is.among(purpose, ["inspect"]), SourcesRootsReady({ publishing: false }), SourcesIndexComplete({ publishing: false }))
      .then(Manifesting.open({})).named("indexed-inspection"),
    where(is.among(purpose, ["inspect"]), SourcesRootsReady({ publishing: false }), no(SourcesIndexComplete({ publishing: false })), Diagnosing._clean({}).is({ clean: false }))
      .then(Manifesting.open({})).named("inspection-errors"),
  ),
);
const StopFromSources = reaction(({ delivery, purpose }) =>
  when(Locating.inspectLocation({ name: "public" }).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ delivery, purpose, interrupted: false }),
  ).then(
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), no(SourcesRootsReady({ publishing: true }))).then(DeliveryArbitration.settle({ delivery })).named("unready-build"),
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), SourcesRootsReady({ publishing: true }), no(Installing._destination({}))).then(DeliveryArbitration.settle({ delivery })).named("undirected"),
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), SourcesRootsReady({ publishing: true }), Installing._destination({}), no(SourcesIndexComplete({ publishing: true })), Diagnosing._clean({}).is({ clean: true }))
      .then(DeliveryArbitration.settle({ delivery })).named("incomplete-build"),
    where(is.among(purpose, ["inspect"]), no(SourcesRootsReady({ publishing: false }))).then(DeliveryArbitration.settle({ delivery })).named("unready-inspection"),
    where(is.among(purpose, ["inspect"]), SourcesRootsReady({ publishing: false }), no(SourcesIndexComplete({ publishing: false })), Diagnosing._clean({}).is({ clean: true }))
      .then(DeliveryArbitration.settle({ delivery })).named("incomplete-inspection"),
  ),
);
const AdvanceFromRender = reaction(({ deploy, enabled }) =>
  when(Manifesting.open({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ interrupted: false }),
    Manifesting._phase({}).is({ phase: "OPEN" }), no(Manifesting._open({})),
    ConfiguredDeploy({}).is({ deploy }), compute(C.deployFlag, { deploy, key: "sitemap" }, enabled), is.among(enabled, [false]),
  ).then(
    where(RenderGateReady({})).then(Manifesting.seal({})).named("complete"),
    where(no(RenderGateReady({})), Diagnosing._clean({}).is({ clean: false })).then(Manifesting.seal({})).named("errors"),
  ),
);
const StopFromRender = reaction(({ delivery }) =>
  when(Manifesting.open({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ delivery, interrupted: false }),
  ).then(
    // A successful later seal belongs to SettleFinalWave, not this stop.
    where(Manifesting._phase({}).is({ phase: "IDLE" })).then(DeliveryArbitration.settle({ delivery })).named("unopened"),
    where(Manifesting._phase({}).is({ phase: "OPEN" }), Manifesting._open({}))
      .then(DeliveryArbitration.settle({ delivery })).named("open-attempt"),
    where(Manifesting._phase({}).is({ phase: "OPEN" }), no(Manifesting._open({})), no(RenderGateReady({})), Diagnosing._clean({}).is({ clean: true }))
      .then(DeliveryArbitration.settle({ delivery })).named("incomplete"),
  ),
);
const SealManifest = reaction(() =>
  when(Templating.evaluateSource({ part: "sitemap" }).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ interrupted: false }),
  ).then(Manifesting.seal({})),
);
const SettleFinalWave = reaction(({ delivery, purpose }) =>
  when(Manifesting.seal({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ delivery, interrupted: false, purpose }),
  ).then(
    where(is.among(purpose, ["inspect"])).then(DeliveryArbitration.settle({ delivery })).named("inspection"),
    where(is.among(purpose, ["publish-configured", "publish-explicit"]), no(PublicationGateReady({})))
      .then(DeliveryArbitration.settle({ delivery })).named("unpublishable"),
  ),
);
const InstallPublishedSite = reaction(({ purpose }) =>
  when(Manifesting.seal({}).responds({})).afterFlowSettles().where(
    DeliveryArbitration._active({}).is({ interrupted: false, purpose }), is.among(purpose, ["publish-configured", "publish-explicit"]),
    PublicationGateReady({}), Installing._installation({}).is({ status: "none" }),
  ).then(Installing.install({ entries: InstallableTree({}) as unknown as Parameters<typeof Installing.install>[0]["entries"] })),
);
const SettleAfterInstallation = reaction(({ delivery }) =>
  when(Installing.install({}).responds({})).where(DeliveryArbitration._active({}).is({ delivery, interrupted: false }))
    .then(DeliveryArbitration.settle({ delivery })),
);
const ReportInstallFailure = reaction(({ code, detail, destination }) =>
  when(Installing.install({}).responds({ status: "failed", code, detail })).where(Installing._destination({}).is({ destination }))
    .then(Diagnosing.report({ scope: "project-staging", severity: "error", source: destination, code, message: detail })),
);

export const build = {
  RejectInvalidBuildDirectory, RejectInvalidBuildDestination, RejectInvalidInspectDirectory, RejectInvalidInspectTarget, BuildSiteAtConfiguredOutput, BuildSiteAtDestination, InspectSite,
  InspectSettingsLocation, StopAfterBaseProblem, LoadSettingsFile, StopAfterSettingsInspection, DecodeSettingsFile, StopAfterSettingsLoad,
  AdvanceFromConfiguration, StopFromConfiguration, InspectTemplatesRoot, InspectConfiguredPublication, InspectPublicRoot, InspectPublicRootAfterPublication,
  LoadContentRoot, LoadTemplatesRoot, LoadPublicRoot, ConfigureBuildDestination,
  AdvanceFromSources, StopFromSources, AdvanceFromRender, StopFromRender, SealManifest, SettleFinalWave,
  InstallPublishedSite, SettleAfterInstallation, ReportInstallFailure,
  RouteOwnerLabel, PublicationPlace, OverlappingStagingPair, UndeclaredDomainPolicy, ConfigurationComplete, SourcesRootsReady, IncompleteSourceOutcome,
  SourcesIndexComplete, IncompleteRenderOutcome, RenderOutputsComplete, RenderGateReady, IncompletePublicationOutcome, PublicationGateReady, InstallableTree,
  InspectionOwner, InspectionInput, SiteInspection, SiteBuildSummary, ReadSiteSummary, BuildRefusalsInterruptDelivery, BuildFaultsInterruptDelivery,
  DiagnoseEstablishBaseProblems, DiagnoseInspectLocationProblems, DiagnoseSettingsLoadProblems, DiagnoseSourceRootProblems, DiagnoseDestinationProblems,
  DiagnoseStagingBoundaryViolations,
};
