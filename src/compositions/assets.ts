import { compute, earlier, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { computations as C, concepts as K } from "@syncpress/concepts";
import { ConfiguredPaths, SiteUrl } from "./configuration.ts";
import { AuthoredRoutedPage, authoredPageBySubject } from "./sources.ts";

const { Diagnosing, DocumentParsing, Embedding, Filing, Manifesting, Paginating, Referencing, Routing, Transcoding } = K;
const raster = "**/*.{avif,gif,jpeg,jpg,png,webp}";
const copyRoles = ["image-candidate", "source-candidate", "input-image", "poster", "media-source", "hyperlink", "download",
  "base", "link-resource", "media", "script", "frame", "embedded-resource", "track"];
const refWarning = "No generated route or output file matches this reference.";

const RelativeBodyReference = view("relative body references in (source)", ({ source }, { producer, file, pagePath, reference, raw, role, status }, { subject, kind, root, matches }) => where(
  Referencing._source({ source }).is({ subject, part: "body" }),
  ...authoredPageBySubject({ root, file, path: pagePath, matches, owner: producer, subject }),
  Referencing._references({ source }).is({ reference, raw, role }),
  compute(C.targetKind, { target: raw }, kind), is.among(kind, ["relative"]), Filing._resolution({ file, address: raw }).is({ status }),
)).many();
const ResolvedLocalBodyReference = view("resolved local body references in (source)", ({ source }, { producer, file, pagePath, reference, raw, role, target, path, assetOwner }, { root }) => where(
  RelativeBodyReference({ source }).is({ producer, file, pagePath, reference, raw, role, status: "found" }),
  Filing._resolve({ file, address: raw }).is({ target, path }), Filing._named({ name: "content" }).is({ root }),
  Filing._file({ file: target }).is({ root }), compute(C.routeOwnerForFile, { file: target }, assetOwner),
)).many();
const UnroutedContentBodyAsset = view("unrouted content assets in (source)", ({ source }, { producer, reference, raw, role, target, path, assetOwner }) => where(
  ResolvedLocalBodyReference({ source }).is({ producer, reference, raw, role, target, path, assetOwner }),
  no(Routing._address({ owner: assetOwner })), no(DocumentParsing._document({ subject: target })),
)).many();
const RasterBodyAssetReference = view("raster image references in (source)", ({ source }, { producer, reference, raw, target, path, assetOwner }, { matches }) => where(
  UnroutedContentBodyAsset({ source }).is({ producer, reference, raw, role: "image", target, path, assetOwner }),
  compute(C.patternMatches, { pattern: raster, path }, matches), is.among(matches, [true]),
)).many();
const CopyableBodyAsset = view("copyable references in (source)", ({ source }, { producer, reference, raw, target, path, assetOwner }, { role, matches }) => [
  where(UnroutedContentBodyAsset({ source }).is({ producer, reference, raw, role, target, path, assetOwner }), is.among(role, copyRoles)),
  where(UnroutedContentBodyAsset({ source }).is({ producer, reference, raw, role: "image", target, path, assetOwner }),
    compute(C.patternMatches, { pattern: raster, path }, matches), is.among(matches, [false])),
]).many();
const ResponsiveBodyImageEmbedding = view("responsive body image awaiting an answer", (_in, { producer, reference, raw, target, path, assetOwner, original }, { source, kind }) => where(
  Referencing._allUnanswered({ part: "body" }).is({ source, reference }),
  Referencing._reference({ reference }).is({ role: "image", raw }),
  compute(C.targetKind, { target: raw }, kind), is.among(kind, ["relative"]),
  RasterBodyAssetReference({ source }).is({ producer, reference, raw, target, path, assetOwner }),
  whether(Transcoding._original({ subject: target }).is({ original })),
)).many();

const HoldNonlocalBodyReferences = reaction(({ source, reference, raw, kind }) =>
  when(Referencing.scan({ part: "body" }).responds({ source })).where(
    Referencing._references({ source }).is({ reference, raw }), compute(C.targetKind, { target: raw }, kind), is.among(kind, ["absolute", "external", "fragment"]),
  ).then(Referencing.resolve({ reference, form: "address", value: raw })),
);
const RetargetRoutedBodyLinks = reaction(({ source, reference, raw, assetOwner, address, retargeted, valid }) =>
  when(Referencing.scan({ part: "body" }).responds({ source })).where(
    ResolvedLocalBodyReference({ source }).is({ reference, raw, assetOwner }), Routing._address({ owner: assetOwner }).is({ address }),
    compute(C.retargetReference, { replacement: address, original: raw }, retargeted), compute(C.isNonemptyBoundaryText, { value: retargeted }, valid),
    is.among(valid, [true]),
  ).then(Referencing.resolve({ reference, form: "address", value: retargeted })),
);
const WarnAndProjectMissingBodyReferences = reaction(({ source, reference, raw, pagePath, target, assetOwner, address, missingPath, valid, diagnostic }) =>
  when(Referencing.scan({ part: "body" }).responds({ source })).then(
    where(RelativeBodyReference({ source }).is({ raw, pagePath, status: "missing" }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: pagePath, target: raw }, address),
      compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
      compute(C.absoluteReferencePath, { target: address }, missingPath),
    ).then(Diagnosing.report({ scope: "references", severity: "warning", code: "MISSING_OUTPUT_REFERENCE", message: refWarning, source: missingPath }).responds({ diagnostic })).named("absent"),
    where(RelativeBodyReference({ source }).is({ reference, raw, pagePath, status: "found" }),
      ResolvedLocalBodyReference({ source }).is({ reference, target, assetOwner }), no(Routing._address({ owner: assetOwner })), DocumentParsing._document({ subject: target }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: pagePath, target: raw }, address),
      compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
      compute(C.absoluteReferencePath, { target: address }, missingPath),
    ).then(Diagnosing.report({ scope: "references", severity: "warning", code: "MISSING_OUTPUT_REFERENCE", message: refWarning, source: missingPath }).responds({ diagnostic })).named("unpublished"),
  ).then(
    where(RelativeBodyReference({ source }).is({ reference, raw, pagePath, status: "missing" }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: pagePath, target: raw }, address),
      compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
      compute(C.absoluteReferencePath, { target: address }, missingPath), Diagnosing._for({ source: missingPath }).is({ diagnostic }),
    ).then(Referencing.resolve({ reference, form: "address", value: address })).named("absent"),
    where(RelativeBodyReference({ source }).is({ reference, raw, pagePath, status: "found" }),
      ResolvedLocalBodyReference({ source }).is({ reference, target, assetOwner }), no(Routing._address({ owner: assetOwner })), DocumentParsing._document({ subject: target }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: pagePath, target: raw }, address),
      compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
      compute(C.absoluteReferencePath, { target: address }, missingPath), Diagnosing._for({ source: missingPath }).is({ diagnostic }),
    ).then(Referencing.resolve({ reference, form: "address", value: address })).named("unpublished"),
  ),
);
const StageCopyableBodyAssets = reaction(({ source, producer, raw, target, path, assetOwner, attempt, projected, address, valid, content, claim }) =>
  when(Referencing.scan({ part: "body" }).responds({ source })).where(
    CopyableBodyAsset({ source }).is({ producer, raw, target, path, assetOwner }), Manifesting._openFor({ producer }).is({ attempt }),
    compute(C.outputPathAddress, { path }, projected), compute(C.retargetReference, { replacement: projected, original: raw }, address),
    compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
    Filing._file({ file: target }).is({ content }), compute(C.artifactClaimForOwner, { owner: assetOwner }, claim),
  ).then(Manifesting.intend({ producer, path, claim, attempt, content, medium: "application/octet-stream" })),
);
const AnswerCopiedBodyAssets = reaction(({ producer, claim, path, source, reference, raw, assetOwner, projected, address, valid, kind }) =>
  when(Manifesting.intend({ producer, claim, path }).responds({ status: "staged" })).where(
    Referencing._allUnanswered({ part: "body" }).is({ source, reference }),
    Referencing._reference({ reference }).is({ raw }),
    compute(C.targetKind, { target: raw }, kind), is.among(kind, ["relative"]),
    CopyableBodyAsset({ source }).is({ producer, reference, raw, path, assetOwner }), compute(C.artifactClaimForOwner, { owner: assetOwner }, claim),
    compute(C.outputPathAddress, { path }, projected), compute(C.retargetReference, { replacement: projected, original: raw }, address),
    compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
  ).then(Referencing.resolve({ reference, form: "address", value: address })),
);
const DiagnoseInvalidBodyReferences = reaction(({ source, subject, file, path, producer, attempt, state, raw, target, assetOwner, assetPath, route, address, root, matches }) =>
  when(Referencing.scan({ part: "body", subject }).responds({ source })).where(
    ...authoredPageBySubject({ root, file, path, matches, owner: producer, subject }),
  ).then(
    where(RelativeBodyReference({ source }).is({ status: "outside" }))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "OUTSIDE_LOCAL_REFERENCE", message: "A local reference escapes the content root." }).responds({})).named("outside"),
    where(RelativeBodyReference({ source }).is({ status: "invalid" }))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The local reference is not a valid address." }).responds({})).named("invalid"),
    where(RelativeBodyReference({ source }).is({ status: "missing", raw }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: path, target: raw }, address), is.among(address, [""]))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The missing local reference cannot be projected." }).responds({})).named("missing"),
    where(ResolvedLocalBodyReference({ source }).is({ raw, target, assetOwner }), no(Routing._address({ owner: assetOwner })), DocumentParsing._document({ subject: target }),
      compute(C.prospectiveLocalReferenceAddress, { sourcePath: path, target: raw }, address), is.among(address, [""]))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The unpublished document reference cannot be projected." }).responds({})).named("unpublished"),
    where(ResolvedLocalBodyReference({ source }).is({ raw, assetOwner }), Routing._address({ owner: assetOwner }).is({ address: route }),
      compute(C.retargetReference, { replacement: route, original: raw }, address), is.among(address, [""]))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The routed reference cannot be rewritten safely." }).responds({})).named("routed"),
    where(UnroutedContentBodyAsset({ source }).is({ raw, path: assetPath }),
      compute(C.outputPathAddress, { path: assetPath }, route), compute(C.retargetReference, { replacement: route, original: raw }, address),
      is.among(address, [""]))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The asset reference cannot be rewritten safely." }).responds({})).named("asset"),
  ).then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const DiagnoseInvalidBodyResolutions = reaction(({ subject, code, detail, file, path, producer, attempt, state }) =>
  when(Referencing.resolve({}).responds({ status: "invalid", part: "body", subject, code, detail })).where(
    AuthoredRoutedPage({}).is({ file, path }), compute(C.pageSubjectForFile, { file }, subject),
  ).then(Diagnosing.report({ scope: "references", severity: "error", source: path, code, message: detail }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const IngestRasterBodyImages = reaction(({ source, target, path, raw, projected, address, valid, content }) =>
  when(Referencing.scan({ part: "body" }).responds({ source })).where(
    RasterBodyAssetReference({ source }).is({ target, path, raw }), Filing._file({ file: target }).is({ content }),
    compute(C.outputPathAddress, { path }, projected), compute(C.retargetReference, { replacement: projected, original: raw }, address),
    compute(C.isNonemptyBoundaryText, { value: address }, valid), is.among(valid, [true]),
  ).then(Transcoding.ingest({ subject: target, content })),
);
const GenerateRasterRenditions = reaction(({ original }) =>
  when(Transcoding.ingest({}).responds({ status: "ingested", original })).then(Transcoding.generateRenditions({ original })),
);
const StageRasterFallbacks = reaction(({ original, producer, path, assetOwner, claim, attempt, content, medium }) =>
  when(Transcoding.generateRenditions({ original }).responds({ status: "generated" })).where(
    ResponsiveBodyImageEmbedding({}).is({ producer, path, assetOwner, original }), Manifesting._openFor({ producer }).is({ attempt }),
    Transcoding._renditions({ original }).is({ fallback: true, content, mediaType: medium }), compute(C.artifactClaimForOwner, { owner: assetOwner }, claim),
  ).then(Manifesting.intend({ producer, path, claim, attempt, content, medium })),
);
const DeclareRasterEmbeddings = reaction(({ producer, claim, path, reference, raw, assetOwner, original, target, width, height, originalFormat,
  fallback, address, attributes, alternative, expects }) =>
  when(Manifesting.intend({ producer, path, claim }).responds({ status: "staged" })).where(
    ResponsiveBodyImageEmbedding({}).is({ producer, reference, raw, path, assetOwner, original, target }),
    compute(C.artifactClaimForOwner, { owner: assetOwner }, claim), Manifesting._openFor({ producer }),
    Transcoding._original({ subject: target }).is({ original, width, height, format: originalFormat }),
    Referencing._reference({ reference }).is({ label: alternative, attributes }),
    compute(C.outputPathAddress, { path }, fallback), compute(C.retargetReference, { replacement: fallback, original: raw }, address),
    // Generation's derived count is stable for this original's stored offers.
    earlier(Transcoding.generateRenditions, { original }, { status: "generated", derived: expects }),
  ).then(Embedding.declare({ subject: reference, alternative, attributes, width, height, expects, original: address, originalFormat })),
);
const StageRasterRenditions = reaction(({ reference, original, producer, attempt, rendition, name, content, medium, paths, prefix, path, claim }) =>
  when(Embedding.declare({ subject: reference }).responds({ status: "declared", completed: false })).where(
    ResponsiveBodyImageEmbedding({}).is({ reference, original, producer }), Manifesting._openFor({ producer }).is({ attempt }),
    Transcoding._renditions({ original }).is({ fallback: false, rendition, name, content, mediaType: medium }),
    ConfiguredPaths({}).is({ paths }), compute(C.configuredPath, { paths, key: "assets" }, prefix), compute(C.joinPath, { prefix, name }, path),
    compute(C.artifactClaimForRendition, { rendition }, claim),
  ).then(Manifesting.intend({ producer, claim, path, content, medium, attempt })),
);
const ProvideRasterOffers = reaction(({ producer, claim, path, reference, original, rendition, format, width, order, address, embedding }) =>
  when(Manifesting.intend({ producer, claim, path }).responds({ status: "staged" })).where(
    ResponsiveBodyImageEmbedding({}).is({ producer, reference, original }), Transcoding._renditions({ original }).is({ rendition, fallback: false, format, width, order }),
    compute(C.artifactClaimForRendition, { rendition }, claim), Embedding._for({ subject: reference }).is({ embedding, complete: false }),
    compute(C.outputPathAddress, { path }, address),
  ).then(Embedding.provideCandidate({ embedding, address, format, width, order })),
);
const AnswerDeclaredEmbeddings = reaction(({ reference, embedding, markup }) =>
  when(Embedding.declare({ subject: reference }).responds({ status: "declared", completed: true, embedding })).where(
    Embedding._markup({ embedding }).is({ markup }),
  ).then(Referencing.resolve({ reference, form: "markup", value: markup })),
);
const AnswerProvidedEmbeddings = reaction(({ embedding, reference, markup }) =>
  when(Embedding.provideCandidate({ embedding }).responds({ status: "provided", completed: true })).where(
    Embedding._embedding({ embedding }).is({ subject: reference }), Embedding._markup({ embedding }).is({ markup }),
  ).then(Referencing.resolve({ reference, form: "markup", value: markup })),
);
const DiagnoseRasterIngestFailures = reaction(({ target, producer, code, detail, path, attempt, state }) =>
  when(Transcoding.ingest({ subject: target }).responds({ status: "invalid", code, detail })).where(
    ResponsiveBodyImageEmbedding({}).is({ target, producer }), AuthoredRoutedPage({}).is({ owner: producer, path }),
  ).then(Diagnosing.report({ scope: "images", severity: "error", source: path, code, message: detail }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseRasterRenditionFailures = reaction(({ original, producer, code, detail, path, attempt, state }) =>
  when(Transcoding.generateRenditions({ original }).responds({ status: "failed", code, detail })).where(
    ResponsiveBodyImageEmbedding({}).is({ original, producer }), AuthoredRoutedPage({}).is({ owner: producer, path }),
  ).then(Diagnosing.report({ scope: "images", severity: "error", source: path, code, message: detail }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseEmbeddingDeclarationFailures = reaction(({ reference, producer, code, detail, path, attempt, state }) =>
  when(Embedding.declare({ subject: reference }).responds({ status: "invalid", code, detail })).where(
    ResponsiveBodyImageEmbedding({}).is({ reference, producer }), AuthoredRoutedPage({}).is({ owner: producer, path }),
  ).then(Diagnosing.report({ scope: "images", severity: "error", source: path, code, message: detail }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const DiagnoseEmbeddingOfferFailures = reaction(({ embedding, reference, producer, code, detail, path, attempt, state }) =>
  when(Embedding.provideCandidate({ embedding }).responds({ status: "invalid", code, detail })).where(
    Embedding._embedding({ embedding }).is({ subject: reference }), ResponsiveBodyImageEmbedding({}).is({ reference, producer }), AuthoredRoutedPage({}).is({ owner: producer, path }),
  ).then(Diagnosing.report({ scope: "images", severity: "error", source: path, code, message: detail }).responds({}))
    .then(where(AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);

const HoldNonlocalLayoutReferences = reaction(({ source, reference, raw, kind }) =>
  when(Referencing.scan({ part: "layout" }).responds({ source })).where(
    Referencing._references({ source }).is({ reference, raw }), compute(C.targetKind, { target: raw }, kind), is.among(kind, ["external", "fragment"]),
  ).then(Referencing.resolve({ reference, form: "address", value: raw })),
);
const RebaseAbsoluteLayoutReferences = reaction(({ source, reference, raw, kind, url, valid }) =>
  when(Referencing.scan({ part: "layout" }).responds({ source })).where(
    Referencing._references({ source }).is({ reference, raw }), compute(C.targetKind, { target: raw }, kind), is.among(kind, ["absolute"]),
    SiteUrl({ target: raw }).is({ url }), compute(C.isNonemptyBoundaryText, { value: url }, valid), is.among(valid, [true]),
  ).then(Referencing.resolve({ reference, form: "address", value: url })),
);
const DiagnoseLayoutReferenceErrors = reaction(({ source, subject, raw, kind, file, path, producer, attempt, state, diagnostic, series, page }) =>
  when(Referencing.scan({ subject, part: "layout" }).responds({ source })).where(
    Referencing._references({ source }).is({ raw }), compute(C.targetKind, { target: raw }, kind),
  ).then(
    where(is.among(kind, ["relative"]), AuthoredRoutedPage({}).is({ file, path }), compute(C.pageSubjectForFile, { file }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative." }).responds({ diagnostic })).named("authored-relative"),
    where(is.among(kind, ["relative"]), Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page }), compute(C.pageSubjectForPage, { page }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: "site.yaml", code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative." }).responds({ diagnostic })).named("pagination-relative"),
    where(is.among(kind, ["absolute"]), SiteUrl({ target: raw }).is({ url: "" }), AuthoredRoutedPage({}).is({ file, path }), compute(C.pageSubjectForFile, { file }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL." }).responds({ diagnostic })).named("authored-invalid-absolute"),
    where(is.among(kind, ["absolute"]), SiteUrl({ target: raw }).is({ url: "" }), Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page }), compute(C.pageSubjectForPage, { page }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: "site.yaml", code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL." }).responds({ diagnostic })).named("pagination-invalid-absolute"),
  ).then(where(Diagnosing._all({}).is({ diagnostic, source: path }), AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const DiagnoseLayoutResolutionErrors = reaction(({ subject, code, detail, file, path, producer, attempt, state, diagnostic, series, page }) =>
  when(Referencing.resolve({}).responds({ status: "invalid", part: "layout", subject, code, detail })).then(
    where(AuthoredRoutedPage({}).is({ file, path }), compute(C.pageSubjectForFile, { file }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: path, code, message: detail }).responds({ diagnostic })).named("authored"),
    where(Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page }), compute(C.pageSubjectForPage, { page }, subject))
      .then(Diagnosing.report({ scope: "references", severity: "error", source: "site.yaml", code, message: detail }).responds({ diagnostic })).named("pagination"),
  ).then(where(Diagnosing._all({}).is({ diagnostic, source: path }), AuthoredRoutedPage({}).is({ path, owner: producer }),
      Manifesting._latestAttempt({ producer }).is({ attempt, state }), is.among(state, ["OPEN", "ABORTED"])).then(Manifesting.abortAttempt({ producer, attempt }))),
);
const FinalLayoutAbsoluteReference = view("final canonical site references", (_in, { raw }, { file, page, series, subject, source, kind }) => [
  where(AuthoredRoutedPage({}).is({ file }), compute(C.pageSubjectForFile, { file }, subject),
    Referencing._finished({ subject, part: "layout" }).is({ source }), Referencing._references({ source }).is({ raw }),
    compute(C.targetKind, { target: raw }, kind), is.among(kind, ["absolute"])),
  where(Paginating._allSeries({}).is({ series }), Paginating._pages({ series }).is({ page }), compute(C.pageSubjectForPage, { page }, subject),
    Referencing._finished({ subject, part: "layout" }).is({ source }), Referencing._references({ source }).is({ raw }),
    compute(C.targetKind, { target: raw }, kind), is.among(kind, ["absolute"])),
]).many();
const MissingAbsoluteReference = view("missing canonical site references", (_in, { missingPath }, { raw, address, path }) => where(
  FinalLayoutAbsoluteReference({}).is({ raw }), compute(C.absoluteReferenceAddress, { target: raw }, address),
  compute(C.absoluteReferenceOutputPath, { target: raw }, path), no(Routing._owner({ address })), no(Manifesting._intent({ path })),
  compute(C.absoluteReferencePath, { target: raw }, missingPath),
)).many();
export const UnrecordedMissingAbsoluteReference = view("unrecorded missing canonical reference", (_in, { missingPath }) => where(
  MissingAbsoluteReference({}).is({ missingPath }), no(Diagnosing._for({ source: missingPath }).is({ severity: "warning", code: "MISSING_OUTPUT_REFERENCE" })),
)).many();
const DiagnoseMissingAbsoluteReferences = reaction(({ missingPath }) =>
  when(Manifesting.seal({}).responds({})).where(UnrecordedMissingAbsoluteReference({}).is({ missingPath }))
    .then(Diagnosing.report({ scope: "references", severity: "warning", code: "MISSING_OUTPUT_REFERENCE", source: missingPath, message: refWarning })),
);

export const assets = {
  RelativeBodyReference, ResolvedLocalBodyReference, UnroutedContentBodyAsset, RasterBodyAssetReference, CopyableBodyAsset, ResponsiveBodyImageEmbedding,
  HoldNonlocalBodyReferences, RetargetRoutedBodyLinks, WarnAndProjectMissingBodyReferences, StageCopyableBodyAssets, AnswerCopiedBodyAssets,
  DiagnoseInvalidBodyReferences, DiagnoseInvalidBodyResolutions, IngestRasterBodyImages, GenerateRasterRenditions, StageRasterFallbacks, DeclareRasterEmbeddings, StageRasterRenditions,
  ProvideRasterOffers, AnswerDeclaredEmbeddings, AnswerProvidedEmbeddings,
  DiagnoseRasterIngestFailures, DiagnoseRasterRenditionFailures, DiagnoseEmbeddingDeclarationFailures, DiagnoseEmbeddingOfferFailures, HoldNonlocalLayoutReferences,
  RebaseAbsoluteLayoutReferences, DiagnoseLayoutReferenceErrors, DiagnoseLayoutResolutionErrors, FinalLayoutAbsoluteReference, MissingAbsoluteReference,
  UnrecordedMissingAbsoluteReference, DiagnoseMissingAbsoluteReferences,
};
