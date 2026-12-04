# Build

Build owns the package-facing `/site/build`, `/site/inspect`, and `/site/summary`
endpoints, boundary delivery interruption via `DeliveryArbitration`, host
staging and boundary diagnostics, the four authoritative completeness gates
(Configuration, Sources, Render, Publication), typed-peer-to-display-label
projection for `Diagnosing`, and summary/inspection projection.

## Boundary endpoints, input admission, and pre-delivery refusals

Each build or inspection runs in a fresh strict application invoked by local
callers (CLI or ESM package API; no network authentication applies). Every
endpoint is a single linear chain of actions followed by one `.afterFlowSettles()`
frontier and one sibling group of terminal answers. Requests that must be
refused before delivery begins are separate endpoint alternatives at the same
path, with receive conditions that are disjoint from each other and from the
build or inspection alternatives.

Input admission runs before any predicate, in the engine's own order:

1. `input.required` keys must be present. `/site/build` requires `directory`.
   `/site/inspect` requires `directory` and `target`. A missing key returns
   `INVALID_INPUT`.
2. `input.defaults` fills an omitted optional key. `/site/build` defaults
   `destination` to `null`.
3. The input validator rejects with `INVALID_INPUT` any value that is not well-formed
   Unicode text, except that `destination` may also be `null`. It checks `directory`,
   `destination`, and `target`, whichever are present.

Each path carries at most one explicit contract and one validator. `/site/build`
declares both on [RejectInvalidBuildDirectory](reaction:fullSite.build.RejectInvalidBuildDirectory),
and they govern all four `/site/build` alternatives. `/site/inspect` declares both
on [RejectInvalidInspectDirectory](reaction:fullSite.build.RejectInvalidInspectDirectory),
and they govern all three `/site/inspect` alternatives. `/site/summary` declares neither.
Every alternative on a path receives that path's required and defaulted keys, so each
`/site/build` alternative binds `directory` and `destination`, and each `/site/inspect`
alternative binds `directory` and `target`.

After admission, every value is well-formed text, or `destination` is `null`. Those
values are representable as `Configuring.Value`, so the predicates below take that
type. The rejection alternatives that remain therefore cover only empty text:

- `/site/build` has four alternatives:
  - [RejectInvalidBuildDirectory](reaction:fullSite.build.RejectInvalidBuildDirectory)
    matches requests where `directory` is [empty](computation:isNonemptyBoundaryText) and
    answers `INVALID_DIRECTORY` directly.
  - [RejectInvalidBuildDestination](reaction:fullSite.build.RejectInvalidBuildDestination)
    matches requests where `directory` is nonempty, `destination` is not
    [absent](computation:isAbsentDestination), and `destination` is empty; it answers
    `INVALID_DESTINATION` directly.
  - [BuildSiteAtConfiguredOutput](reaction:fullSite.build.BuildSiteAtConfiguredOutput)
    matches requests where `directory` is nonempty and `destination` is absent (`null`).
  - [BuildSiteAtDestination](reaction:fullSite.build.BuildSiteAtDestination)
    matches requests where `directory` and a present `destination` are both nonempty.
- `/site/inspect` has three alternatives:
  [RejectInvalidInspectDirectory](reaction:fullSite.build.RejectInvalidInspectDirectory)
  (`directory` empty; `INVALID_DIRECTORY`),
  [RejectInvalidInspectTarget](reaction:fullSite.build.RejectInvalidInspectTarget)
  (`directory` nonempty and `target` empty; `INVALID_TARGET`), and
  [InspectSite](reaction:fullSite.build.InspectSite) (both nonempty).
- [ReadSiteSummary](reaction:fullSite.build.ReadSiteSummary) answers
  `/site/summary` with [SiteBuildSummary](former:fullSite.build.SiteBuildSummary).

The user-visible error codes are:

- `INVALID_INPUT`: a required key is missing; `directory` or `target` is not
  well-formed text; or `destination` is neither `null` nor well-formed text.
- `INVALID_DIRECTORY`, `INVALID_DESTINATION`, `INVALID_TARGET`: the value is
  well-formed text but empty.
- `INSPECTION_TARGET_NOT_FOUND`, `BUILD_HAS_ERRORS`, `BUILD_INCOMPLETE`: unchanged
  terminal outcomes, described below.

Refusals in these alternatives happen before `DeliveryArbitration.begin`, so they
create no delivery and reject directly at the boundary without arbitration.

```endpoints
fullSite.build.RejectInvalidBuildDirectory at /site/build
fullSite.build.RejectInvalidBuildDestination at /site/build
fullSite.build.BuildSiteAtConfiguredOutput at /site/build
fullSite.build.BuildSiteAtDestination at /site/build
fullSite.build.RejectInvalidInspectDirectory at /site/inspect
fullSite.build.RejectInvalidInspectTarget at /site/inspect
fullSite.build.InspectSite at /site/inspect
fullSite.build.ReadSiteSummary at /site/summary
```

## Endpoint flow and wave authorization

Each admitted flow begins in its endpoint's linear chain: `DeliveryArbitration.begin({ purpose })`
allocates the single active delivery, and then `Locating.establishBase({ path: directory })`
grounds `directory`. The purpose is a composition value. `DeliveryArbitration` retains
it without interpreting it, and the composition reads it back from `_active`:

- `BuildSiteAtConfiguredOutput` declares purpose `"publish-configured"`.
- `BuildSiteAtDestination` declares purpose `"publish-explicit"`.
- `InspectSite` declares purpose `"inspect"`. Inspection writes nothing, so it has no
  publication place.

Every endpoint chain is linear: `receive` → `begin` → `establishBase` → one
`.afterFlowSettles()` terminal stage. The one exception is `BuildSiteAtDestination`,
whose chain has one more stage between `establishBase` and the terminal stage:
`Locating.inspectLocation({ name: "publication", path: destination })`. The
explicit publication place is therefore admitted by the chain itself, before any
Wave 1 step runs, and Wave 2 reads that place from state. `Locating.inspectLocation`
returns `status: "problem"` as data when no base is grounded, rather than refusing, so
this stage produces a response on every path, including a base `problem`. The terminal
stage is anchored to the chain's last ask, which every admitted path reaches. A refusal
of any chain stage is answered by the refusal funnel and interrupts the flow.

**Reliance on request fields.** An endpoint chain's own stages may use fields that its
`receive(...)` binds. Those fields are the flow's request record. The terminal stage of
`InspectSite` uses `target` that way. `BuildSiteAtDestination`'s publication stage uses
`destination` that way, and every chain uses `directory` for `establishBase`. Internal
reactions do not read the request record. Each one reads only the state it needs,
through queries, and the concept actions that trigger it.

Every later step is its own internal reaction, with a typed trigger on the previous
step's response. Each step reads what it needs from state, through queries, rather than
from a binding carried by a continuation. Every step also requires
`DeliveryArbitration._active` with `interrupted: false`, so an interrupted flow starts no
further step. Because each application runs one flow, `_active` identifies that flow's
own delivery and purpose.

Each gate is a pair of complementary reactions. Both are keyed on the occurrence
that ends the wave, and both are deferred with `.afterFlowSettles()`, so they run
at the first frontier after that wave's ordinary work drains:

- The **advance** reaction runs when the gate holds. It dispatches the next wave's
  first step.
- The **stop** reaction runs when the gate does not hold. It calls
  `DeliveryArbitration.settle(delivery)`, with `delivery` read from `_active`.

Every stop reaction settles, and every advance reaction dispatches, so the delivery
settles exactly once. A flow that is interrupted never settles, and its refusal or
fault has already answered it.

The endpoint's terminal group is the only place that answers. It is one
`.afterFlowSettles()` stage in the endpoint chain, conditioned on
`no(DeliveryArbitration._active({}))`. That condition holds only after a stop
reaction or the final settlement has run. Because the stage is anchored to the
endpoint's own ask, it answers only at a frontier after the settlement. The terminal
group is declared once per alternative, so each alternative knows its own mode and
needs nothing from `_active` after settlement: build alternatives answer with the
publication gate, and the inspect alternative answers with the inspection owner.
Gates 1 to 3 run before settlement, and they read the purpose from `_active`.

1. **Wave 1 (Configuration):**
   - [InspectSettingsLocation](reaction:fullSite.build.InspectSettingsLocation) is
     triggered by the `Locating.establishBase` response with `status: "grounded"`.
     It inspects `site.yaml` as place `settings`.
     [StopAfterBaseProblem](reaction:fullSite.build.StopAfterBaseProblem) is triggered
     by an `establishBase` response with `status: "problem"`, and settles.
   - [LoadSettingsFile](reaction:fullSite.build.LoadSettingsFile) is triggered by the
     `settings` inspection response. Only when `Locating._named("settings")` is
     admitted with `contained: true` and `resolved: true` does it call
     `Filing.replaceTreeFromFile` with the place's `real` path.
     [StopAfterSettingsInspection](reaction:fullSite.build.StopAfterSettingsInspection)
     is triggered by the same response when those flags do not hold, and settles.
   - [DecodeSettingsFile](reaction:fullSite.build.DecodeSettingsFile) is triggered by the
     `Filing.replaceTreeFromFile` response for `settings`. Only when
     [SettingsDocument](view:fullSite.configuration.SettingsDocument) holds does it call
     `Configuring.load` with the file, its UTF-8 text, and the
     [Syncpress configuration schema](computation:syncpressConfigSchema).
     [StopAfterSettingsLoad](reaction:fullSite.build.StopAfterSettingsLoad) is triggered
     by the same response when `SettingsDocument` does not hold, and settles.
   - *Gate 1:* [AdvanceFromConfiguration](reaction:fullSite.build.AdvanceFromConfiguration)
     is triggered by the `Configuring.load` response, with `.afterFlowSettles()`. When
     [ConfigurationComplete](view:fullSite.build.ConfigurationComplete) holds, it
     dispatches Wave 2 by inspecting the content place with `Locating.inspectLocation`
     at its path from [ConfiguredPaths](view:fullSite.configuration.ConfiguredPaths).
     [StopFromConfiguration](reaction:fullSite.build.StopFromConfiguration) is triggered
     by the same response when `ConfigurationComplete` does not hold, and settles. This
     covers a `site.yaml` that is invalid or fails domain policy.
2. **Wave 2 (Sources & Index):** the root inspections run in sequence, so each root
   inspection is triggered only by the previous inspection's response. Each root load
   is triggered only after the last root inspection, so every required place is
   admitted before any load. Inspection writes nothing, so the places each flow
   requires differ. `/site/inspect` requires the four project places
   `{settings, content, templates, public}` and no publication place.
   `/site/build` additionally requires [PublicationPlace](view:fullSite.build.PublicationPlace)
   (explicit `destination`, or configured `output`).
   - [InspectTemplatesRoot](reaction:fullSite.build.InspectTemplatesRoot) is triggered by
     the `content` inspection response and inspects `templates`.
   - [InspectConfiguredPublication](reaction:fullSite.build.InspectConfiguredPublication)
     is triggered by the `templates` inspection response, for purpose
     `"publish-configured"`. It inspects the publication place at the configured
     `output` path.
   - [InspectPublicRoot](reaction:fullSite.build.InspectPublicRoot) is triggered by the
     `templates` inspection response, for any other purpose. It inspects `public`.
   - [InspectPublicRootAfterPublication](reaction:fullSite.build.InspectPublicRootAfterPublication)
     is triggered by a publication inspection response only when that inspection follows
     the templates inspection in this flow (`earlier(Locating.inspectLocation, { name: "templates" }, {})`)
     and the purpose is `"publish-configured"`. The explicit publication inspection
     runs before templates, so it cannot trigger this step, and it cannot arm Gate 2
     early. This step inspects `public`, which is therefore always the last root inspected.
   - [LoadContentRoot](reaction:fullSite.build.LoadContentRoot) is triggered by the
     `public` inspection response, and loads `content` with
     `Filing.replaceTreeFromDirectory` only when `content` is contained and resolved and
     [OverlappingStagingPair](view:fullSite.build.OverlappingStagingPair) is empty over
     the places the flow requires. Before any load, every required place is pairwise
     disjoint: no pair may appear in `OverlappingStagingPair` (`Locating._overlapping`),
     so `public` can never overlap `content` or `templates`, and no source root can overlap
     another source root, `settings`, or (for `/site/build`) output.
   - [LoadTemplatesRoot](reaction:fullSite.build.LoadTemplatesRoot) is triggered by the
     `content` load response with `status: "loaded"`, and loads `templates` under the same
     conditions.
   - [LoadPublicRoot](reaction:fullSite.build.LoadPublicRoot) is triggered by the
     `templates` load response with `status: "loaded"`, and loads `public` under the same
     conditions.
   - [ConfigureBuildDestination](reaction:fullSite.build.ConfigureBuildDestination) is
     triggered by the `public` load response with `status: "loaded"`. For purposes
     `"publish-configured"` and `"publish-explicit"` only, and only when
     [PublicationPlace](view:fullSite.build.PublicationPlace) is valid (contained when
     configured `output`) and participates in no `OverlappingStagingPair`, it calls
     `Installing.configureDestination` with
     [transaction prefix](computation:publicationTransactionPrefix) of that place.
   - *Gate 2:* [AdvanceFromSources](reaction:fullSite.build.AdvanceFromSources) is
     triggered by the last root inspection response, the `public` inspection, with
     `.afterFlowSettles()`. Its ordinary consequences, the root loads and the Sources
     work they cause (see `Sources.md`), drain before its frontier, so the gate reads
     their results. It holds when [SourcesRootsReady](view:fullSite.build.SourcesRootsReady)
     holds for the flow's required places; for every purpose except `"inspect"`,
     `Installing._destination` is present; and either
     [SourcesIndexComplete](view:fullSite.build.SourcesIndexComplete) holds or
     `Diagnosing._clean` is `false`. It dispatches Wave 3 by calling `Manifesting.open()`.
     [StopFromSources](reaction:fullSite.build.StopFromSources) is the complementary
     reaction and calls `DeliveryArbitration.settle(delivery)`.
3. **Wave 3 (Render & Manifest):** kickoff is the `Manifesting.open` response.
   Opening `Manifesting` triggers `public/` staging, authored page rendering
   (`Rendering.md`), body/layout asset and image resolution (`Assets.md`), and
   deployment work (`Deployment.md`).
   - *Gate 3:* [AdvanceFromRender](reaction:fullSite.build.AdvanceFromRender) holds
     when `interrupted: false`, `Manifesting._phase` is `OPEN`, `no(Manifesting._open)`,
     and either [RenderGateReady](view:fullSite.build.RenderGateReady) holds or
     `Diagnosing._clean` is `false`. It dispatches Wave 4 for `/site/build` and
     `/site/inspect` alike, through exactly one of the two kickoffs below.
     [StopFromRender](reaction:fullSite.build.StopFromRender) holds in the
     complementary case and calls `DeliveryArbitration.settle(delivery)`.
4. **Wave 4 (Sitemap, Seal & Verify):** every advancing flow reaches a seal, and
   every seal is followed by settlement, whatever the sitemap switch says:
   - *Sitemap disabled* (the [deploy switch](computation:deployFlag) `sitemap` is
     false): `AdvanceFromRender` calls `Manifesting.seal()` directly. That seal
     response is the Wave 4 terminal occurrence.
   - *Sitemap enabled:* `AdvanceFromRender` evaluates the sitemap through
     [RenderSitemap](reaction:fullSite.deployment.RenderSitemap) and does not seal.
     [StageSitemap](reaction:fullSite.deployment.StageSitemap) intends the rendered
     output under `producer` = [file route owner](computation:routeOwnerForFile) of
     `site.yaml` and `claim` = [node claim](computation:artifactClaimForNode) of
     `["deploy", "sitemap"]`, only when [origin presence](computation:hasSiteOrigin)
     holds and the evaluation rendered. [SealManifest](reaction:fullSite.build.SealManifest)
     calls `Manifesting.seal()` on the sitemap evaluation's response, with either
     status and deferred with `.afterFlowSettles()`, so it runs at the first frontier
     after the staging cascade has drained. An absent claim (no origin, a contested
     or invalid intent, or a failed evaluation) still reaches sealing. The publication
     gate then fails, and the diagnostics or durable facts give the terminal answer.
   - Sealing fans out post-seal missing-reference warnings in `Assets.md`.
   - *Final settlement:* [SettleFinalWave](reaction:fullSite.build.SettleFinalWave),
     keyed on the seal response from either kickoff and deferred with
     `.afterFlowSettles()`, calls `DeliveryArbitration.settle(delivery)` when
     `interrupted: false` and the flow will not install: for `/site/inspect`, or for a
     build whose publication gate does not hold. Otherwise it does nothing.
   - *Installation (builds whose gate holds):*
     [InstallPublishedSite](reaction:fullSite.build.InstallPublishedSite), keyed on the
     same seal response and deferred with `.afterFlowSettles()`, runs when
     `interrupted: false`, the purpose is not `"inspect"`, and
     [PublicationGateReady](view:fullSite.build.PublicationGateReady) holds. It calls
     `Installing.install` with [InstallableTree](former:fullSite.build.InstallableTree)
     as its only consequence input. The former never appears in a trigger, because every
     trigger on an install response uses an empty pattern.
     `Installing.install` reports every expected outcome as returned data, never as a
     refusal: `installed` with its counts, or `failed` with a code and detail. Each outcome
     is recorded in `Installing._installation`. A returned failure therefore starts no
     refusal funnel, and the generic interruption does not fire.
     [SettleAfterInstallation](reaction:fullSite.build.SettleAfterInstallation) is the one
     typed reaction on the install response, whatever its status. It settles the delivery
     when one is active, so a build that installs settles exactly once. The install is the
     only settlement path for such a build, and it runs only when the gate holds.
     [ReportInstallFailure](reaction:fullSite.build.ReportInstallFailure) is triggered by an
     install response with `status: "failed"`, and reports that response's `code` and
     `detail` under `scope: "project-staging"`.
     An install refusal is unreachable in composition. `InstallPublishedSite` runs only
     after Gate 2 has established `Installing._destination`, and the tree is the validated
     output of `Manifesting`. If a refusal occurred anyway, the standard funnel would answer
     the request and the generic interruption would apply.
5. **Terminal group (endpoint):** after the final settlement, the endpoint's single
   sibling group is the only answer owner. It reads the state queries
   `Installing._installation` and `Diagnosing._clean`, and it never follows an action
   whose input is a former. Its branches are mutually exclusive. They split first on
   `Installing._installation` status (`"installed"`, `"failed"`, or `"none"`) and, for
   `"none"`, on `Diagnosing._clean`:
   - `/site/build`, when `Installing._installation` has status `"installed"`: answers
     with its `written`, `replaced`, `kept`, and `removed` counts and
     [SiteBuildSummary](former:fullSite.build.SiteBuildSummary). The install itself, which
     takes [InstallableTree](former:fullSite.build.InstallableTree), ran in
     `InstallPublishedSite`. That tree projects the sealed `Manifesting._entries()`
     deduplicated file tree in ascending UTF-8 `path` order into `Installing.Tree`
     `{ path, content }` records with copied bytes.
   - `/site/build`, when the status is `"failed"`: answers `INSTALLATION_FAILED` with
     the recorded failure, `respond({ error: "INSTALLATION_FAILED", code, detail })`.
   - `/site/build`, when the status is `"none"` (no install ran) and
     `Diagnosing._clean` is `false`: answers `BUILD_HAS_ERRORS`, covering failed gates.
   - `/site/build`, when the status is `"none"` and `Diagnosing._clean` is `true`:
     answers `BUILD_INCOMPLETE`.
   - `/site/inspect`: answers `{ owner, inspection }` with `owner` (from
     [RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel)) and
     [SiteInspection](former:fullSite.build.SiteInspection) when
     [InspectionOwner](view:fullSite.build.InspectionOwner) matches `target`, read from
     the request record, or answers `INSPECTION_TARGET_NOT_FOUND` otherwise.
     `/site/inspect` never invokes `Installing`.

## Obligation: boundary delivery interruption

Under sync-engine 1.2.0 semantics, only an interpreter or integrity failure
suppresses subsequent settlement frontiers, while standard boundary funnels
cover action refusals and faults with correlated response attempts and leave
deferred `.afterFlowSettles()` stages eligible (with `NOT_PENDING` refusing a
second answer only after a deferred stage could already run `Installing.install`).
[BuildRefusalsInterruptDelivery](reaction:fullSite.build.BuildRefusalsInterruptDelivery)
(on `when(refused({}))`) and
[BuildFaultsInterruptDelivery](reaction:fullSite.build.BuildFaultsInterruptDelivery)
(on `when(faulted({}))`) record `DeliveryArbitration.interrupt` on the active
delivery read from `DeliveryArbitration._active` for every post-`begin` action
refusal or fault in the flow. Every subsequent gate and step then sees
`interrupted: true` and neither advances, settles, nor emits a second boundary
answer. A refusal before `begin` finds no active delivery and interrupts nothing,
`Installing.install` returns its expected failures as data, so the install step raises no
refusal. A fault during `Installing.install` still reaches the boundary through the
standard funnels. These two generic triggers need no action-specific field, so
they stay generic.

## Obligations: durable completion facts and phase-local gates

Missing outcomes under `Diagnosing._clean` never pass silently through
quiescence. Durable completion views remain queryable and true across later
phases (including after `Manifesting.seal()`), while phase-local guards combine
those durable facts with the current `Manifesting._phase`:

- **Configuration completion (durable):**
  [ConfigurationComplete](view:fullSite.build.ConfigurationComplete) requires
  `Locating._base`, contained `Locating._named("settings")`, UTF-8 `site.yaml`
  in `Filing`, positive schema acceptance in `Configuring._accepted`,
  `Diagnosing._clean`, `Converting._profile("markdown")` and `("verbatim")`,
  `Transcoding._policy`, and `no(`
  [UndeclaredDomainPolicy](view:fullSite.build.UndeclaredDomainPolicy) `)`
  verifying every configured collection, redirect, and pagination series in
  `Cataloging`, `Redirecting`, and `Paginating`.
- **Sources completion (durable):**
  [SourcesRootsReady](view:fullSite.build.SourcesRootsReady) verifies the four
  `Locating` project places (`settings`, `content`, `templates`, `public`) and, for
  `/site/build` only, [PublicationPlace](view:fullSite.build.PublicationPlace);
  containment on the configured places the flow uses (`settings`, `content`,
  `templates`, `public`, plus configured `output` for `/site/build`); full
  pairwise disjointness over those places (`no(`
  [OverlappingStagingPair](view:fullSite.build.OverlappingStagingPair) `)` across
  all unordered pairs of them); and the three loaded `Filing` roots (`content`,
  `templates`, `public`);
  [SourcesIndexComplete](view:fullSite.build.SourcesIndexComplete) additionally
  requires `no(` [IncompleteSourceOutcome](view:fullSite.build.IncompleteSourceOutcome)
  `)` verifying every `Filing("templates")` file in `Templating._template`, every
  `.md`/`.html` in `DocumentParsing._document` and `Layering._present`, every
  published page in `Routing._address` (under
  [file route owner](computation:routeOwnerForFile)), every page matching
  [excerpt separator](computation:excerptSeparator) via
  [excerpt presence](computation:hasRawExcerpt) in `Converting._for(file, "excerpt")`,
  and every `(catalog, publishedPage)` in `Cataloging._evaluated`.
- **Render outputs completion (durable) and Render gate (phase-local):**
  [RenderOutputsComplete](view:fullSite.build.RenderOutputsComplete) is durable
  across sealing: it requires `no(Manifesting._open)` and `no(`
  [IncompleteRenderOutcome](view:fullSite.build.IncompleteRenderOutcome) `)`
  verifying: every `Filing("public")` file via `Manifesting._claim(owner, claim, path)`
  with matching digest (using [primary artifact claim](computation:artifactClaimForOwner));
  every authored routed page via `Referencing._finished` on
  [file page subject](computation:pageSubjectForFile) (`part: "layout"`) and
  `Manifesting._claim` at [output path](computation:addressOutputPath); every
  `Redirecting` rule via `Routing._owner` and `Manifesting._claim` under
  [redirect route owner](computation:routeOwnerForRedirect); every `Paginating`
  series `paginated: true` with every page in `Routing._owner` (under
  [pagination route owner](computation:routeOwnerForPage)), `Referencing._finished`
  on [pagination page subject](computation:pageSubjectForPage) (`part: "layout"`),
  and `Manifesting._claim`; [deploy switch](computation:deployFlag)
  `requireNotFound` met by authored `/404.html`; and enabled `.nojekyll` and
  `feed.path` (checked via [feed presence](computation:hasConfiguredFeed) and
  [feed field extraction](computation:feedField)) via exact
  `(routeOwnerForFile(configFile), artifactClaimForNode(node))` claims in
  `Manifesting._claim` so `public/` files at the same path cannot satisfy them.
  [RenderGateReady](view:fullSite.build.RenderGateReady) is the Wave 3
  phase-local guard requiring `Manifesting._phase` `OPEN` and
  `RenderOutputsComplete`.
- **Publication gate (phase-local over durable facts):**
  [PublicationGateReady](view:fullSite.build.PublicationGateReady) reads only
  durable completion facts together with terminal `SEALED` phase (never
  `RenderGateReady`): `Diagnosing._clean`, `Manifesting._phase` `SEALED`,
  `no(Manifesting._open)`, `ConfigurationComplete`, `SourcesRootsReady`,
  `SourcesIndexComplete`, `RenderOutputsComplete`, `Installing._destination`
  (for `/site/build`), `no(`
  [IncompletePublicationOutcome](view:fullSite.build.IncompletePublicationOutcome)
  `)` verifying enabled `sitemap.xml` via exact
  `(routeOwnerForFile(configFile), artifactClaimForNode(sitemapNode))` in
  `Manifesting._claim` and every `Routing._claims` entry at
  `(owner, artifactClaimForOwner(owner), addressOutputPath)`,
  `no(Referencing._allUnanswered("layout"))`, and `no(`
  [UnrecordedMissingAbsoluteReference](view:fullSite.assets.UnrecordedMissingAbsoluteReference)
  `)` positively proving every missing pre-rebase canonical site-absolute layout
  reference (`raw`) has its `MISSING_OUTPUT_REFERENCE` warning recorded in
  `Diagnosing._for`.
  During `Installing.install`, an OS failure or kill between moving the prior
  destination aside and renaming the staged sibling tree can leave the
  destination absent with the prior tree in the sibling transaction directory;
  `Installing` attempts restoration without guaranteeing durability, and
  re-running `/site/build` reproduces the destination deterministically.

## Staging diagnostics, display labels, summary, and inspection

Host staging and boundary problems report to `Diagnosing` under
`scope: "project-staging"`. Each host action that can report a `status: "problem"`
has its own typed reaction, which binds that action's response `code` and `detail`
directly and reports them without a generic classifier:

- [DiagnoseEstablishBaseProblems](reaction:fullSite.build.DiagnoseEstablishBaseProblems)
  matches `Locating.establishBase` responses with `status: "problem"`.
- [DiagnoseInspectLocationProblems](reaction:fullSite.build.DiagnoseInspectLocationProblems)
  matches `Locating.inspectLocation` responses with `status: "problem"` and a code other
  than `BASE_NOT_GROUNDED`. A base that is not grounded is already reported by
  `DiagnoseEstablishBaseProblems`, so that code is not reported a second time.
- [DiagnoseSettingsLoadProblems](reaction:fullSite.build.DiagnoseSettingsLoadProblems)
  matches `Filing.replaceTreeFromFile` responses with `status: "problem"`.
- [DiagnoseSourceRootProblems](reaction:fullSite.build.DiagnoseSourceRootProblems)
  matches `Filing.replaceTreeFromDirectory` responses with `status: "problem"`.
- [DiagnoseDestinationProblems](reaction:fullSite.build.DiagnoseDestinationProblems)
  matches `Installing.configureDestination` responses with `status: "problem"`.
- [DiagnoseStagingBoundaryViolations](reaction:fullSite.build.DiagnoseStagingBoundaryViolations)
  diagnoses admitted boundary violations on `Locating.inspectLocation`—escaping
  `settings`, `content`, `templates`, `public`, or (for `/site/build`) configured
  `output`, and every [OverlappingStagingPair](view:fullSite.build.OverlappingStagingPair)
  across the places the flow requires—as well as non-UTF-8 `site.yaml` loaded by
  `Filing.replaceTreeFromFile`.

[RouteOwnerLabel](view:fullSite.build.RouteOwnerLabel) is the single boundary
mapping typed `RouteOwner` identities to operator-facing display text (`Filing`
path, [redirect label](computation:redirectDisplayLabel), or
[pagination source path](computation:paginationSourcePath)) before any call to
`Diagnosing`, ensuring `Diagnosing` never receives raw peer identities.

[SiteBuildSummary](former:fullSite.build.SiteBuildSummary) forms `pages` (total
`Routing._claims()` count across authored pages, redirects, and pagination),
`files` (`Filing._files()` count), `destination` (`Installing._destination` or
`null`), normalized `policy` (from `Configuring` and domain policy owners),
`diagnosis` (`Diagnosing._rendered`), and `diagnostics` (`Diagnosing._all`).
[InspectionInput](view:fullSite.build.InspectionInput) derives an inspected
owner's input dependencies directly from `Filing`, `Templating._subjectTree`,
and `site.yaml` (replacing retired `DependencyTracking`), while
[SiteInspection](former:fullSite.build.SiteInspection) projects `route`,
`source`, `template` (with transitive tree), `layers` and `origins`, `rendering`
and `renderings` (derived from `Templating`/`Converting`/`Referencing`,
replacing retired `RenderTracking`), `memberships`, `dependencies`, `outputs`
(including primary and [rendition](computation:artifactClaimForRendition) claims
from `Manifesting._byProducer`), `claims` (labelled through `RouteOwnerLabel`),
and `diagnostics`.

```computations
isAbsentDestination(value: Configuring.Value) : Flag
  Reports whether an admitted `destination` is `null`, the value that the input default supplies when the caller omits it.

isNonemptyBoundaryText(value: Configuring.Value) : Flag
  Reports whether an admitted boundary value (`directory`, `destination`, or `target`) is nonempty text. Admission has already ensured that every such value is well-formed text or `null`.

redirectDisplayLabel(from: String) : String
  Formats an operator-facing display label `redirect <from>` for a Redirecting.Redirect route owner.
```
