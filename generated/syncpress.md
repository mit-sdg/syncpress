<!-- Generated from the Syncpress assembly. Do not edit. -->
<!-- Manifest producer: @mit-sdg/sync-engine@1.2.0; concept specification: sync-engine.concept-specification@1; renderer: @mit-sdg/sync-engine@1.2.0. -->

# Syncpress — assembled read-back

_Assembled by sync-engine from registered concepts and composition. Edit the concept_
_specifications and composition source, then regenerate this file._

## Concepts

### Cataloging

Defined in [Cataloging](../design/concepts/Cataloging.md), line 1.

#### Actions

- `declare(name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null) : returns (status: DeclareStatus, catalog?: Catalog, changed?: Flag, code?: String, detail?: String)`
- `index(catalog: Catalog, item: Item, path: String, tiebreak: String, card: Values) : returns (status: IndexStatus, entry?: Entry, changed?: Flag, code?: String, detail?: String)`
  - Refuses `INDEX_CATALOG_NOT_FOUND`: There is no such catalog.
  - Refuses `INDEX_INVALID_TEXT`: Indexing path and tiebreak must be well-formed text.
- `unindex(catalog: Catalog, item: Item) : returns (entry: Entry)`
  - Refuses `UNINDEX_NOT_INCLUDED`: This item is not indexed in that catalog.
- `removeCatalog(name: String) : returns (catalog: Catalog, count: Number)`
  - Refuses `REMOVE_CATALOG_NOT_FOUND`: There is no such catalog.
- `withdraw(item: Item) : returns (item: Item, count: Number)`
- `reset() : returns (count: Number)`

#### Queries

- `_catalogs() : many (catalog: Catalog, name: String, selector: String, direction: Direction, sort: String | null, condition: Condition | null)`
- `_named(name: String) : optional (catalog: Catalog, selector: String, direction: Direction, sort: String | null, condition: Condition | null)`
- `_entries(catalog: Catalog) : many (entry: Entry, item: Item, card: Values)`
- `_membership(item: Item) : many (entry: Entry, catalog: Catalog, name: String)`
- `_position(catalog: Catalog, item: Item) : optional (index: Number)`
- `_evaluated(catalog: Catalog, item: Item) : optional (included: Flag)`
- `_record() : one (catalogs: Values)`

#### Instances

- `Cataloging` — instance of `Cataloging` — [Syncpress application types and instances](../design/types.md), line 19.
  - `Item` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 20.

### Commanding

Defined in [Commanding](../design/concepts/Commanding.md), line 1.

#### Actions

- `captureArguments(arguments: Arguments | null) : returns (words: Arguments)`
  - Refuses `INVALID_ARGUMENTS`: Arguments must be an ordinary dense list of text values.
  - Refuses `INVOCATION_CAPTURED`: This command invocation already has different words.
- `writeLine(stream: Stream, text: String) : returns (stream: Stream, text: String)`
  - Refuses `INVALID_STREAM`: A command stream must be output or error.
  - Refuses `INVALID_TEXT`: A command line must be well-formed text.
- `setExitStatus(code: Number) : returns (code: Number, changed: Flag)`
  - Refuses `INVALID_EXIT_CODE`: A command exit code must be a safe integer from 0 through 255.
  - Refuses `EXIT_SELECTED`: This command invocation already has another exit status.

#### Queries

- `_invocation() : optional (words: Arguments)`
- `_outcome() : optional (code: Number)`

#### Instances

- `Commanding` — instance of `Commanding` — [Syncpress application types and instances](../design/types.md), line 21.

### Configuring

Defined in [Configuring](../design/concepts/Configuring.md), line 1.

#### Actions

- `load(subject: Subject, source: String, schema: Schema) : returns (status: LoadStatus, document: Document, changed: Flag, problemCount: Number)`
  - Refuses `LOAD_INVALID_SOURCE`: Configuration source must be well-formed text.
  - Refuses `LOAD_INVALID_SCHEMA`: Configuration schema must be a valid declarative schema.
- `remove(subject: Subject) : returns (document: Document)`
  - Refuses `REMOVE_DOCUMENT_NOT_FOUND`: There is no configuration document for this subject.

#### Queries

- `_accepted(subject: Subject) : optional (document: Document, values: Values)`
- `_value(subject: Subject, path: Keys) : optional (value: Value)`
- `_entries(subject: Subject, path: Keys) : many (key: String, value: Value, node: Node)`
- `_items(subject: Subject, path: Keys) : many (index: Number, value: Value, node: Node)`
- `_node(subject: Subject, path: Keys) : optional (node: Node, line: Number, column: Number)`
- `_location(subject: Subject, path: Keys) : optional (line: Number, column: Number)`
- `_problems(subject: Subject) : many (code: String, message: String, line: Number, column: Number)`

#### Instances

- `Configuring` — instance of `Configuring` — [Syncpress application types and instances](../design/types.md), line 22.
  - `Subject` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 23.

### Converting

Defined in [Converting](../design/concepts/Converting.md), line 1.

#### Actions

- `declareProfile(name: String, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag) : returns (status: ProfileStatus, profile?: Profile, changed?: Flag, code?: String, detail?: String)`
- `convert(subject: Subject, part: String, profile: Profile, source: String) : returns (status: ConvertStatus, conversion?: Conversion, output?: String, code?: String, detail?: String)`
  - Refuses `CONVERT_PROFILE_NOT_FOUND`: There is no such current rendering profile.
  - Refuses `CONVERT_INVALID_INPUT`: A conversion part and source must be well-formed text.
- `removeConversions(subject: Subject) : returns (subject: Subject, count: Number)`

#### Queries

- `_profile(name: String) : optional (profile: Profile, kind: Kind, extensions: Extensions, raw: Flag, headingIds: Flag)`
- `_conversion(conversion: Conversion) : optional (subject: Subject, part: String, profile: Profile, digest: String, output: String)`
- `_for(subject: Subject, part: String) : optional (conversion: Conversion, profile: Profile, digest: String, output: String)`

#### Instances

- `Converting` — instance of `Converting` — [Syncpress application types and instances](../design/types.md), line 24.
  - `Subject` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 25.

### DeliveryArbitration

Defined in [DeliveryArbitration](../design/concepts/DeliveryArbitration.md), line 1.

#### Actions

- `begin(purpose: String) : returns (delivery: Delivery)`
  - Refuses `BEGIN_DELIVERY_ACTIVE`: A delivery is already active.
- `interrupt(delivery: Delivery) : returns (delivery: Delivery, changed: Flag)`
  - Refuses `INTERRUPT_DELIVERY_NOT_ACTIVE`: There is no such active delivery.
- `check(delivery: Delivery) : returns (delivery: Delivery, interrupted: Flag)`
  - Refuses `CHECK_DELIVERY_NOT_ACTIVE`: There is no such active delivery.
- `settle(delivery: Delivery) : returns (delivery: Delivery, interrupted: Flag)`
  - Refuses `SETTLE_DELIVERY_NOT_ACTIVE`: There is no such active delivery.

#### Queries

- `_delivery(delivery: Delivery) : optional (interrupted: Flag)`
- `_active() : optional (delivery: Delivery, interrupted: Flag, purpose: String)`

#### Instances

- `DeliveryArbitration` — instance of `DeliveryArbitration` — [Syncpress application types and instances](../design/types.md), line 26.

### Diagnosing

Defined in [Diagnosing](../design/concepts/Diagnosing.md), line 1.

#### Actions

- `report(scope?: String, severity: Severity, code: String, message: String, source?: String, line?: Number, column?: Number) : returns (diagnostic: Diagnostic)`
  - Refuses `UNKNOWN_SEVERITY`: A diagnostic is an error or a warning.
  - Refuses `INVALID_TEXT`: Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text.
  - Refuses `INVALID_LOCATION`: A location needs a source; line and column must be positive safe integers, and a column needs a line.
- `addRelatedLocation(diagnostic: Diagnostic, source: String, line?: Number, column?: Number, note: String) : returns (relation: Relation)`
  - Refuses `INVALID_TEXT`: Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text.
  - Refuses `DIAGNOSTIC_NOT_FOUND`: There is no such diagnostic.
  - Refuses `INVALID_LOCATION`: A location needs a source; line and column must be positive safe integers, and a column needs a line.
- `retractGroup(scope?: String, source?: String) : returns (scope?: String, source?: String, count: Number)`
  - Refuses `INVALID_TEXT`: Scopes, codes, messages, sources, diagnostic identities, and notes must be well-formed text.
- `clear() : returns (count: Number)`

#### Queries

- `_all() : many (diagnostic: Diagnostic, scope?: String, severity: Severity, code: String, message: String, source?: String, line?: Number, column?: Number)`
- `_errors() : many (diagnostic: Diagnostic, scope?: String, code: String, message: String, source?: String, line?: Number, column?: Number)`
- `_for(source?: String) : many (diagnostic: Diagnostic, scope?: String, severity: Severity, code: String, message: String, line?: Number, column?: Number)`
- `_related(diagnostic: Diagnostic) : many (source: String, line?: Number, column?: Number, note: String)`
- `_rendered() : one (text: String)`
- `_clean() : one (clean: Flag)`

#### Instances

- `Diagnosing` — instance of `Diagnosing` — [Syncpress application types and instances](../design/types.md), line 27.

### DocumentParsing

Defined in [DocumentParsing](../design/concepts/DocumentParsing.md), line 1.

#### Actions

- `parseDocument(subject: Subject, text: String) : returns (status: ParseStatus, document?: Document, attributes?: Values, body?: String, bodyLine?: Number, code?: String, detail?: String, line?: Number, column?: Number)`
  - Refuses `PARSE_INVALID_TEXT`: Document text must be well-formed Unicode text.
- `removeDocument(subject: Subject) : returns (document: Document)`
  - Refuses `REMOVE_DOCUMENT_NOT_FOUND`: There is no parsed document for this subject.

#### Queries

- `_document(subject: Subject) : optional (document: Document, attributes: Values, body: String, bodyLine: Number)`
- `_all() : many (document: Document, subject: Subject)`

#### Instances

- `DocumentParsing` — instance of `DocumentParsing` — [Syncpress application types and instances](../design/types.md), line 28.
  - `Subject` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 29.

### Embedding

Defined in [Embedding](../design/concepts/Embedding.md), line 1.

#### Actions

- `declare(subject: Subject, alternative: String, width: Number, height: Number, expects: Number, original: String, originalFormat: Format, attributes: Attributes) : returns (status: DeclareStatus, embedding?: Embedding, changed?: Flag, completed?: Flag, code?: String, detail?: String)`
- `provideCandidate(embedding: Embedding, address: String, format: Format, width: Number, order: Number) : returns (status: OfferStatus, offer?: Offer, embedding: Embedding, arrived?: Number, changed?: Flag, completed?: Flag, code?: String, detail?: String)`
  - Refuses `PROVIDE_EMBEDDING_NOT_FOUND`: There is no such embedding.
  - Refuses `PROVIDE_EMBEDDING_COMPLETE`: A completed embedding cannot accept a changed or additional offer.
- `withdraw(subject: Subject) : returns (embedding: Embedding, count: Number)`
  - Refuses `WITHDRAW_EMBEDDING_NOT_FOUND`: There is no such embedding.

#### Queries

- `_embedding(embedding: Embedding) : optional (subject: Subject, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)`
- `_for(subject: Subject) : optional (embedding: Embedding, original: String, originalFormat: Format, expects: Number, arrived: Number, complete: Flag)`
- `_offers(embedding: Embedding) : many (offer: Offer, address: String, format: Format, width: Number, order: Number)`
- `_markup(embedding: Embedding) : optional (markup: String)`

#### Instances

- `Embedding` — instance of `Embedding` — [Syncpress application types and instances](../design/types.md), line 30.
  - `Subject` is `Referencing.Reference` — [Syncpress application types and instances](../design/types.md), line 31.

### Filing

Defined in [Filing](../design/concepts/Filing.md), line 1.

#### Actions

- `replaceTreeFromFile(name: String, source: String, path: String) : returns (status: Status, root?: Root, file?: File, digest?: String, count?: Number, changed?: Flag, code?: String, detail?: String)`
  - Refuses `INVALID_SOURCE`: A host load needs well-formed, non-empty name and source text.
  - Refuses `PATH_LEAVES_ROOT`: A file path must stay inside its root.
  - Refuses `INVALID_PATH`: A file path must use the canonical portable form.
- `replaceTreeFromDirectory(name: String, directory: String) : returns (status: Status, root?: Root, count?: Number, changed?: Flag, code?: String, detail?: String)`
  - Refuses `INVALID_SOURCE`: A host load needs well-formed, non-empty name and source text.
- `ensureRoot(name: String) : returns (root: Root)`
- `putFile(root: Root, path: String, content: Bytes) : returns (file: File, digest: String, changed: Flag)`
  - Refuses `ROOT_NOT_FOUND`: There is no such root.
  - Refuses `PATH_LEAVES_ROOT`: A file path must stay inside its root.
  - Refuses `INVALID_PATH`: A file path must use the canonical portable form.
- `putBase64File(root: Root, path: String, encoded: String) : returns (file: File, digest: String, changed: Flag)`
  - Refuses `INVALID_ENCODING`: Staged file content must use canonical Base64.
  - Refuses `ROOT_NOT_FOUND`: There is no such root.
  - Refuses `PATH_LEAVES_ROOT`: A file path must stay inside its root.
  - Refuses `INVALID_PATH`: A file path must use the canonical portable form.
- `discard(file: File) : returns (root: Root, path: String, name: String)`
  - Refuses `FILE_NOT_FOUND`: There is no such file.

#### Queries

- `_root(root: Root) : optional (name: String)`
- `_named(name: String) : optional (root: Root)`
- `_file(file: File) : optional (root: Root, path: String, name: String, content: Bytes, digest: String)`
- `_text(file: File) : optional (text: String)`
- `_at(root: Root, path: String) : optional (file: File, digest: String)`
- `_files() : many (file: File, root: Root, path: String)`
- `_under(root: Root, prefix: String) : many (file: File, path: String, digest: String)`
- `_resolve(file: File, address: String) : optional (target: File, path: String)`
- `_resolution(file: File, address: String) : one (status: ResolutionStatus)`

#### Instances

- `Filing` — instance of `Filing` — [Syncpress application types and instances](../design/types.md), line 32.

### Holding

Defined in [Holding](../design/concepts/Holding.md), line 1.

#### Actions

- `awaitStop() : returns (hold: Hold, reason: Reason)`

#### Queries

- `_hold(hold: Hold) : optional (state: State, reason: Reason | null)`
- `_holding() : one (holding: Number)`

#### Instances

- `Holding` — instance of `Holding` — [Syncpress application types and instances](../design/types.md), line 33.

### Installing

Defined in [Installing](../design/concepts/Installing.md), line 1.

#### Actions

- `configureDestination(destination: String, prefix: String) : returns (status: DestinationStatus, destination?: String, existing?: Number, code?: String, detail?: String)`
- `install(entries: Tree) : returns (status: InstallStatus, written?: Number, replaced?: Number, kept?: Number, removed?: Number, code?: String, detail?: String)`
  - Refuses `INSTALL_DESTINATION_NOT_DIRECTED`: No destination has been directed.

#### Queries

- `_destination() : optional (destination: String, prefix: String)`
- `_installation() : one (status: InstallStatus, written?: Number, replaced?: Number, kept?: Number, removed?: Number, code?: String, detail?: String)`
- `_observed() : many (path: String, kind: EntryKind, digest?: String)`

#### Instances

- `Installing` — instance of `Installing` — [Syncpress application types and instances](../design/types.md), line 34.

### Layering

Defined in [Layering](../design/concepts/Layering.md), line 1.

#### Actions

- `contribute(subject: Subject, rank: Number, values: Values) : returns (layer: Layer)`
  - Refuses `CONTRIBUTE_INVALID_RANK`: A layer rank must be a finite number.
  - Refuses `CONTRIBUTE_INVALID_VALUES`: A layer contribution must be a finite JSON-like mapping.
  - Refuses `CONTRIBUTE_RANK_TAKEN`: This subject already has a layer at this rank.
- `setLayers(subject: Subject, layers: LayerSpecs) : returns (subject: Subject, count: Number)`
  - Refuses `SET_INVALID_LAYERS`: Layers must be a dense list of distinct finite ranks with valid mappings.
- `withdraw(subject: Subject, rank: Number) : returns (layer: Layer)`
  - Refuses `WITHDRAW_INVALID_RANK`: A layer rank must be a finite number.
  - Refuses `WITHDRAW_NO_SUCH_LAYER`: This subject has no layer at this rank.
- `clear(subject: Subject) : returns (subject: Subject, count: Number)`

#### Queries

- `_present(subject: Subject) : optional (count: Number)`
- `_resolved(subject: Subject) : one (values: Values)`
- `_value(subject: Subject, path: Keys) : optional (value: Value)`
- `_flag(subject: Subject, path: Keys, otherwise: Flag) : one (value: Flag)`
- `_equal(subject: Subject, path: Keys, value: Value) : one (present: Flag, equal: Flag)`
- `_origin(subject: Subject, path: Keys) : optional (rank: Number, layer: Layer)`
- `_leafOrigins(subject: Subject) : many (path: Keys, rank: Number, layer: Layer)`
- `_layers(subject: Subject) : many (layer: Layer, rank: Number, values: Values)`

#### Instances

- `Layering` — instance of `Layering` — [Syncpress application types and instances](../design/types.md), line 35.
  - `Subject` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 36.

### Locating

Defined in [Locating](../design/concepts/Locating.md), line 1.

#### Actions

- `establishBase(path: String) : returns (status: Status, path?: String, real?: String, code?: Code, detail?: String)`
  - Refuses `ESTABLISH_INVALID_LOCATION`: A base directory path must be well-formed, nonempty text.
- `inspectLocation(name: String, path: String) : returns (status: Status, place?: Place, path?: String, real?: String, contained?: Flag, resolved?: Flag, code?: Code, detail?: String)`
  - Refuses `INSPECT_INVALID_LOCATION`: A location name and path must be well-formed, nonempty text.

#### Queries

- `_base() : optional (path: String, real: String)`
- `_place(place: Place) : optional (name: String, path: String, real: String, contained: Flag, resolved: Flag)`
- `_named(name: String) : optional (place: Place)`
- `_overlapping(place: Place, other: Place) : one (overlapping: Flag)`

#### Instances

- `Locating` — instance of `Locating` — [Syncpress application types and instances](../design/types.md), line 37.

### Manifesting

Defined in [Manifesting](../design/concepts/Manifesting.md), line 1.

#### Actions

- `open() : returns (changed: Flag)`
  - Refuses `OPEN_ALREADY_SEALED`: A sealed manifest cannot be reopened.
- `beginAttempt(producer: Producer) : returns (producer: Producer, attempt: Number)`
  - Refuses `BEGIN_MANIFEST_NOT_OPEN`: The manifest must be open before beginning an attempt.
  - Refuses `BEGIN_ATTEMPT_EXHAUSTED`: This producer has no remaining safe attempt number.
- `intend(producer: Producer, claim: Claim, path: String, content: Content, medium: String, attempt?: Number) : returns (status: IntendStatus, intent?: Intent, path: String, digest?: String, code?: String, detail?: String)`
  - Refuses `INTEND_MANIFEST_NOT_OPEN`: The manifest must be open to intend an artifact.
  - Refuses `INTEND_STALE_ATTEMPT`: This producer attempt is not active.
- `commitAttempt(producer: Producer, attempt: Number) : returns (status: CommitStatus, producer: Producer, dropped: Number)`
  - Refuses `COMMIT_MANIFEST_NOT_OPEN`: The manifest must be open to commit an attempt.
  - Refuses `COMMIT_NOT_OPEN`: This producer has no open attempt.
  - Refuses `COMMIT_STALE_ATTEMPT`: This producer attempt is no longer active.
- `abortAttempt(producer: Producer, attempt: Number) : returns (status: AbortStatus, producer: Producer, discarded: Number)`
  - Refuses `ABORT_MANIFEST_NOT_OPEN`: The manifest must be open to abort an attempt.
  - Refuses `ABORT_STALE_ATTEMPT`: This producer attempt is no longer active.
  - Refuses `ABORT_ALREADY_COMMITTED`: A committed attempt cannot be aborted.
- `retractProducer(producer: Producer) : returns (producer: Producer, count: Number)`
  - Refuses `RETRACT_MANIFEST_NOT_OPEN`: The manifest must be open to retract a producer.
- `seal() : returns (count: Number, changed: Flag)`
  - Refuses `SEAL_NOT_OPEN`: The manifest must be open before sealing.
  - Refuses `SEAL_ATTEMPTS_OPEN`: The manifest cannot be sealed while producer attempts remain open.

#### Queries

- `_phase() : one (phase: Phase)`
- `_intent(path: String) : optional (digest: String, medium: String)`
- `_claim(producer: Producer, claim: Claim, path: String) : optional (digest: String, medium: String)`
- `_producers(path: String) : many (producer: Producer)`
- `_byProducer(producer: Producer) : many (path: String, claim: Claim, digest: String, medium: String)`
- `_open() : many (producer: Producer, attempt: Number)`
- `_openFor(producer: Producer) : optional (attempt: Number)`
- `_latestAttempt(producer: Producer) : optional (attempt: Number, state: AttemptState)`
- `_entries() : many (path: String, content: Bytes, digest: String, medium: String)`

#### Instances

- `Manifesting` — instance of `Manifesting` — [Syncpress application types and instances](../design/types.md), line 38.
  - `Claim` is `ArtifactClaim` — [Syncpress application types and instances](../design/types.md), line 40.
  - `Producer` is `RouteOwner` — [Syncpress application types and instances](../design/types.md), line 39.

### Paginating

Defined in [Paginating](../design/concepts/Paginating.md), line 1.

#### Actions

- `declare(name: String, perPage: Number, routePattern: String) : returns (status: SeriesStatus, series?: Series, changed?: Flag, code?: String, detail?: String)`
- `paginate(series: Series, items: Items) : returns (series: Series, count: Number)`
  - Refuses `PAGINATE_SERIES_NOT_FOUND`: There is no such pagination series.
  - Refuses `PAGINATE_INVALID_ITEMS`: Pagination items must be a dense list of item identities.
- `withdraw(name: String) : returns (series: Series, count: Number)`
  - Refuses `WITHDRAW_SERIES_NOT_FOUND`: There is no such pagination series.

#### Queries

- `_series(name: String) : optional (series: Series, perPage: Number, routePattern: String, paginated: Flag)`
- `_allSeries() : many (series: Series, name: String, perPage: Number, routePattern: String, paginated: Flag)`
- `_pages(series: Series) : many (page: Page, number: Number, total: Number, address: String, previous?: String, next?: String, items: Items)`
- `_page(page: Page) : optional (series: Series, name: String, number: Number, total: Number, address: String, previous?: String, next?: String, items: Items)`

#### Instances

- `Paginating` — instance of `Paginating` — [Syncpress application types and instances](../design/types.md), line 41.
  - `Item` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 42.

### Redirecting

Defined in [Redirecting](../design/concepts/Redirecting.md), line 1.

#### Actions

- `declare(from: String, to: String) : returns (status: RedirectStatus, redirect?: Redirect, targetKind?: TargetKind, changed?: Flag, code?: String, detail?: String)`
- `remove(from: String) : returns (redirect: Redirect)`
  - Refuses `REMOVE_REDIRECT_NOT_FOUND`: There is no redirect for this source route.
- `clear() : returns (count: Number)`

#### Queries

- `_redirect(from: String) : optional (redirect: Redirect, to: String, targetKind: TargetKind)`
- `_byId(redirect: Redirect) : optional (from: String, to: String, targetKind: TargetKind)`
- `_all() : many (redirect: Redirect, from: String, to: String, targetKind: TargetKind)`

#### Instances

- `Redirecting` — instance of `Redirecting` — [Syncpress application types and instances](../design/types.md), line 43.

### Referencing

Defined in [Referencing](../design/concepts/Referencing.md), line 1.

#### Actions

- `scan(subject: Subject, part: String, text: String) : returns (source: Source, count: Number, replaced: Flag, completed: Flag)`
  - Refuses `SCAN_INVALID_TEXT`: Scan part and HTML text must be well-formed text.
- `resolve(reference: Reference, form: Form, value: String) : returns (status: ResolveStatus, reference: Reference, source?: Source, subject?: Subject, part?: String, changed?: Flag, completed?: Flag, code?: String, detail?: String)`
  - Refuses `RESOLVE_INVALID_VALUE`: A reference answer must be well-formed text.
  - Refuses `RESOLVE_INVALID_FORM`: Answer form must be address or markup.
  - Refuses `RESOLVE_REFERENCE_NOT_FOUND`: There is no such current reference.
  - Refuses `RESOLVE_SOURCE_FINISHED`: A finished HTML source cannot accept a changed answer.
- `drop(subject: Subject, part: String) : returns (source: Source, count: Number, dropped: Flag)`
  - Refuses `DROP_INVALID_PART`: Scan part must be well-formed text.

#### Queries

- `_source(source: Source) : optional (subject: Subject, part: String)`
- `_reference(reference: Reference) : optional (reference: Reference, source: Source, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes, form?: Form, answer?: String)`
- `_references(source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes, form?: Form, answer?: String)`
- `_unanswered(source: Source) : many (reference: Reference, raw: String, kind: Kind, role: Role, tag: String, attribute: Attribute, element: Element, slot: Slot, index: Number, label: String, line: Number, column: Number, attributes?: Attributes)`
- `_finished(subject: Subject, part: String) : optional (source: Source, text: String)`
- `_allUnanswered(part: String) : many (subject: Subject, source: Source, reference: Reference)`

#### Instances

- `Referencing` — instance of `Referencing` — [Syncpress application types and instances](../design/types.md), line 44.
  - `Subject` is `PageSubject` — [Syncpress application types and instances](../design/types.md), line 45.

### Routing

Defined in [Routing](../design/concepts/Routing.md), line 1.

#### Actions

- `claim(owner: Owner, address: String) : returns (status: ClaimStatus, claim?: Claim, address: String, changed?: Flag, holder?: Owner, code?: String, detail?: String)`
- `release(owner: Owner) : returns (claim: Claim, address: String)`
  - Refuses `RELEASE_NOT_CLAIMED`: This owner has claimed no address.

#### Queries

- `_address(owner: Owner) : optional (address: String)`
- `_owner(address: String) : optional (owner: Owner)`
- `_claims() : many (owner: Owner, address: String)`

#### Instances

- `Routing` — instance of `Routing` — [Syncpress application types and instances](../design/types.md), line 46.
  - `Owner` is `RouteOwner` — [Syncpress application types and instances](../design/types.md), line 47.

### Serving

Defined in [Serving](../design/concepts/Serving.md), line 1.

#### Actions

- `open(host: String, port: Number) : returns (server: Server, host: String, port: Number)`
  - Refuses `INVALID_SERVER`: A server needs a host and a port between 0 and 65535.
  - Refuses `ADDRESS_UNAVAILABLE`: This address could not be listened on.
- `serveDirectory(server: Server, directory: String) : returns (server: Server, directory: String, readers: Number)`
  - Refuses `SERVER_NOT_OPEN`: There is no such open server.
  - Refuses `INVALID_PUBLICATION`: A publication needs a well-formed, non-empty directory path.
  - Refuses `PUBLICATION_UNAVAILABLE`: This published directory could not be served.
- `close(server: Server) : returns (server: Server)`
  - Refuses `SERVER_NOT_FOUND`: There is no such server.
  - Refuses `SERVER_CLOSE_FAILED`: This server could not be closed.

#### Queries

- `_server(server: Server) : optional (host: String, port: Number, state: State, directory: String | null)`
- `_readers(server: Server) : one (readers: Number)`

#### Instances

- `Serving` — instance of `Serving` — [Syncpress application types and instances](../design/types.md), line 48.

### Templating

Defined in [Templating](../design/concepts/Templating.md), line 1.

#### Actions

- `define(name: String, source: String) : returns (status: DefineStatus, template?: Template, changed?: Flag, code?: Code, message?: String, line?: Number, column?: Number)`
  - Refuses `DEFINE_INVALID_INPUT`: Template name must be nonempty well-formed text and source must be well-formed text.
- `forget(name: String) : returns (template: Template)`
  - Refuses `FORGET_TEMPLATE_NOT_FOUND`: There is no such template.
- `evaluateSource(subject: Subject, part: String, source: String, context: Values, trusted: Paths, sourceName?: String, sourceLine?: Number) : returns (status: EvaluateStatus, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)`
  - Refuses `EVALUATE_SOURCE_INVALID_INPUT`: Evaluation part, source, and optional source location metadata must be well-formed.
- `evaluateTemplate(template: Template, subject: Subject, part: String, context: Values, trusted: Paths) : returns (status: EvaluateStatus, output?: String, code?: Code, message?: String, source?: String, line?: Number, column?: Number)`
  - Refuses `EVALUATE_TEMPLATE_INVALID_PART`: Evaluation part must be nonempty well-formed text.

#### Queries

- `_template(name: String) : optional (template: Template, digest: String)`
- `_tree(template: Template) : many (used: String)`
- `_subjectTree(subject: Subject, part: String) : many (used: String)`

#### Instances

- `Templating` — instance of `Templating` — [Syncpress application types and instances](../design/types.md), line 49.
  - `Subject` is `PageSubject` — [Syncpress application types and instances](../design/types.md), line 50.

### Transcoding

Defined in [Transcoding](../design/concepts/Transcoding.md), line 1.

#### Actions

- `configurePolicy(widths: Widths, formats: Formats) : returns (status: PolicyStatus, changed?: Flag, code?: String, detail?: String)`
- `ingest(subject: Subject, content: Bytes) : returns (status: IngestStatus, original?: Original, digest?: String, format?: Format, width?: Number, height?: Number, animated?: Flag, changed?: Flag, code?: String, detail?: String)`
  - Refuses `INGEST_INVALID_CONTENT`: Image content must be bytes.
- `generateRenditions(original: Original) : returns (status: GenerateStatus, original: Original, count?: Number, derived?: Number, changed?: Flag, code?: String, detail?: String)`
  - Refuses `GENERATE_POLICY_NOT_CONFIGURED`: An image rendition policy must be configured first.
  - Refuses `GENERATE_ORIGINAL_NOT_FOUND`: There is no such ingested image.
- `removeSource(subject: Subject) : returns (subject: Subject, count: Number)`

#### Queries

- `_policy() : optional (widths: Widths, formats: Formats)`
- `_original(subject: Subject) : optional (original: Original, digest: String, format: Format, width: Number, height: Number, animated: Flag)`
- `_renditions(original: Original) : many (rendition: Rendition, width: Number, height: Number, format: Format, animated: Flag, order: Number, digest: String, extension: Extension, name: String, mediaType: MediaType, fallback: Flag, content: Bytes)`
- `_rendition(rendition: Rendition) : optional (original: Original, width: Number, height: Number, format: Format, animated: Flag, order: Number, digest: String, extension: Extension, name: String, mediaType: MediaType, fallback: Flag)`

#### Instances

- `Transcoding` — instance of `Transcoding` — [Syncpress application types and instances](../design/types.md), line 51.
  - `Subject` is `Filing.File` — [Syncpress application types and instances](../design/types.md), line 52.

### Watching

Defined in [Watching](../design/concepts/Watching.md), line 1.

#### Actions

- `open(directory: String, settling: Number, excluded: String, prefix: String) : returns (watch: Watch)`
  - Refuses `INVALID_WATCH`: A watch needs a directory and a positive settling duration.
  - Refuses `DIRECTORY_MISSING`: This required directory is missing.
  - Refuses `DIRECTORY_UNSUPPORTED`: This required location must be a directory that is not a symbolic link.
  - Refuses `DIRECTORY_UNOBSERVABLE`: This directory could not be observed.
- `waitForChange(watch: Watch, within: Number) : returns (changed: Flag, watching: Flag)`
  - Refuses `WATCH_NOT_FOUND`: There is no such watch.
  - Refuses `INVALID_WATCH`: A watch needs a directory and a positive settling duration.
  - Refuses `WATCH_FAILED`: The host watch stopped unexpectedly.
- `close(watch: Watch) : returns (watch: Watch)`
  - Refuses `WATCH_NOT_FOUND`: There is no such watch.

#### Queries

- `_watch(watch: Watch) : optional (directory: String, settling: Number, state: State)`
- `_excluded(watch: Watch) : many (path: String)`
- `_open() : many (watch: Watch)`

#### Instances

- `Watching` — instance of `Watching` — [Syncpress application types and instances](../design/types.md), line 53.

## Application types

Concrete types:

- `ArtifactClaim` — [Syncpress application types and instances](../design/types.md), line 14.
- `PageSubject` — [Syncpress application types and instances](../design/types.md), line 11.
- `RouteOwner` — [Syncpress application types and instances](../design/types.md), line 8.

## Computations

- `absoluteReferenceAddress(target: String) : String` — [Assets](../design/compositions/Assets.md), line 219.
- `absoluteReferenceOutputPath(target: String) : String` — [Assets](../design/compositions/Assets.md), line 222.
- `absoluteReferencePath(target: String) : String` — [Assets](../design/compositions/Assets.md), line 216.
- `addressOutputPath(address: String) : String` — [Syncpress application types and instances](../design/types.md), line 96.
- `artifactClaimForNode(node: Configuring.Node) : ArtifactClaim` — [Syncpress application types and instances](../design/types.md), line 78.
- `artifactClaimForOwner(owner: RouteOwner) : ArtifactClaim` — [Syncpress application types and instances](../design/types.md), line 72.
- `artifactClaimForRendition(rendition: Transcoding.Rendition) : ArtifactClaim` — [Syncpress application types and instances](../design/types.md), line 75.
- `asStringLayerValue(value: Layering.Value) : String` — [Sources](../design/compositions/Sources.md), line 168.
- `asTextValue(value: Configuring.Value) : String` — [Configuration](../design/compositions/Configuration.md), line 114.
- `atomFeedSource() : String` — [Deployment](../design/compositions/Deployment.md), line 224.
- `cardAddress(card: Values) : String` — [Deployment](../design/compositions/Deployment.md), line 215.
- `cardSummary(card: Values) : String` — [Deployment](../design/compositions/Deployment.md), line 227.
- `cardTitle(card: Values) : String` — [Deployment](../design/compositions/Deployment.md), line 218.
- `collectionCondition(entry: Configuring.Value) : Cataloging.Condition` — [Configuration](../design/compositions/Configuration.md), line 159.
- `collectionDirection(entry: Configuring.Value) : Cataloging.Direction` — [Configuration](../design/compositions/Configuration.md), line 147.
- `collectionSelector(entry: Configuring.Value) : String` — [Configuration](../design/compositions/Configuration.md), line 144.
- `collectionSort(entry: Configuring.Value) : String` — [Configuration](../design/compositions/Configuration.md), line 153.
- `configuredPath(paths: Configuring.Value, key: String) : String` — [Syncpress application types and instances](../design/types.md), line 117.
- `defaultRuleMatch(entry: Configuring.Value) : String` — [Sources](../design/compositions/Sources.md), line 156.
- `defaultRuleValues(entry: Configuring.Value) : Layering.Values` — [Sources](../design/compositions/Sources.md), line 159.
- `deployFlag(deploy: Configuring.Value, key: String) : Flag` — [Syncpress application types and instances](../design/types.md), line 126.
- `deploymentFailureYamlPath(kind: String, key: String) : Configuring.Keys` — [Deployment](../design/compositions/Deployment.md), line 236.
- `deriveAddress(path: String) : String` — [Sources](../design/compositions/Sources.md), line 171.
- `domainPolicyFailurePath(section: String, entryKey: String, code: String) : Configuring.Keys` — [Configuration](../design/compositions/Configuration.md), line 165.
- `excerptSeparator(markdown: Configuring.Value) : String` — [Syncpress application types and instances](../design/types.md), line 120.
- `fallbackDiagnosticSource(reported: String, fallback: String) : String` — [Rendering](../design/compositions/Rendering.md), line 151.
- `feedEntryUpdated(card: Values) : String` — [Deployment](../design/compositions/Deployment.md), line 221.
- `feedField(deploy: Configuring.Value, key: String) : String` — [Syncpress application types and instances](../design/types.md), line 132.
- `frontMatterRank() : Number` — [Sources](../design/compositions/Sources.md), line 162.
- `hasCollectionCondition(entry: Configuring.Value) : Flag` — [Configuration](../design/compositions/Configuration.md), line 156.
- `hasCollectionSort(entry: Configuring.Value) : Flag` — [Configuration](../design/compositions/Configuration.md), line 150.
- `hasConfiguredFeed(deploy: Configuring.Value) : Flag` — [Syncpress application types and instances](../design/types.md), line 129.
- `hasRawExcerpt(body: String, separator: String) : Flag` — [Syncpress application types and instances](../design/types.md), line 123.
- `hasSiteOrigin(site: Configuring.Value) : Flag` — [Syncpress application types and instances](../design/types.md), line 114.
- `imageFormats(images: Configuring.Value) : Transcoding.Formats` — [Configuration](../design/compositions/Configuration.md), line 141.
- `imageWidths(images: Configuring.Value) : Transcoding.Widths` — [Configuration](../design/compositions/Configuration.md), line 138.
- `isAbsentDestination(value: Configuring.Value) : Flag` — [Build](../design/compositions/Build.md), line 461.
- `isLoopbackHost(host: String) : Flag` — [Sessions](../design/compositions/Sessions.md), line 204.
- `isNonemptyBoundaryText(value: Configuring.Value) : Flag` — [Build](../design/compositions/Build.md), line 464.
- `isStringLayerValue(value: Layering.Value) : Flag` — [Sources](../design/compositions/Sources.md), line 165.
- `joinPath(prefix: String, name: String) : String` — [Assets](../design/compositions/Assets.md), line 207.
- `markdownExtensions(markdown: Configuring.Value) : Converting.Extensions` — [Configuration](../design/compositions/Configuration.md), line 129.
- `markdownHeadingIds(markdown: Configuring.Value) : Flag` — [Configuration](../design/compositions/Configuration.md), line 135.
- `markdownRaw(markdown: Configuring.Value) : Flag` — [Configuration](../design/compositions/Configuration.md), line 132.
- `normalizeLoopbackHost(host: String) : String` — [Sessions](../design/compositions/Sessions.md), line 207.
- `outputPathAddress(path: String) : String` — [Syncpress application types and instances](../design/types.md), line 93.
- `pageSelectionError(path: String, data: Layering.Values) : String` — [Syncpress application types and instances](../design/types.md), line 108.
- `pageSelectionErrorDetail(path: String, data: Layering.Values) : String` — [Syncpress application types and instances](../design/types.md), line 111.
- `pageSelectionValid(path: String, data: Layering.Values) : Flag` — [Syncpress application types and instances](../design/types.md), line 102.
- `pageSubjectForFile(file: Filing.File) : PageSubject` — [Syncpress application types and instances](../design/types.md), line 66.
- `pageSubjectForPage(page: Paginating.Page) : PageSubject` — [Syncpress application types and instances](../design/types.md), line 69.
- `paginationBodySource() : String` — [Deployment](../design/compositions/Deployment.md), line 233.
- `paginationField(entry: Configuring.Value, key: String) : String` — [Syncpress application types and instances](../design/types.md), line 135.
- `paginationPerPage(entry: Configuring.Value) : Number` — [Configuration](../design/compositions/Configuration.md), line 162.
- `paginationSourcePath(name: String, number: Number) : String` — [Syncpress application types and instances](../design/types.md), line 138.
- `patternMatches(pattern: String, path: String) : Flag` — [Syncpress application types and instances](../design/types.md), line 90.
- `projectAbsoluteSiteUrl(base: String, origin: String, address: String) : String` — [Configuration](../design/compositions/Configuration.md), line 126.
- `projectSiteUrl(base: String, target: String) : String` — [Configuration](../design/compositions/Configuration.md), line 123.
- `prospectiveLocalReferenceAddress(sourcePath: String, target: String) : String` — [Assets](../design/compositions/Assets.md), line 213.
- `publicationTransactionPrefix(destination: String) : String` — [Syncpress application types and instances](../design/types.md), line 99.
- `redirectDisplayLabel(from: String) : String` — [Build](../design/compositions/Build.md), line 467.
- `redirectHtmlDocument(target: String, canonical: String) : String` — [Deployment](../design/compositions/Deployment.md), line 212.
- `retargetReference(replacement: String, original: String) : String` — [Assets](../design/compositions/Assets.md), line 210.
- `routeOwnerForFile(file: Filing.File) : RouteOwner` — [Syncpress application types and instances](../design/types.md), line 57.
- `routeOwnerForPage(page: Paginating.Page) : RouteOwner` — [Syncpress application types and instances](../design/types.md), line 63.
- `routeOwnerForRedirect(redirect: Redirecting.Redirect) : RouteOwner` — [Syncpress application types and instances](../design/types.md), line 60.
- `selectPageProfile(path: String, data: Layering.Values) : String` — [Syncpress application types and instances](../design/types.md), line 105.
- `selectPageTemplate(data: Layering.Values) : String` — [Rendering](../design/compositions/Rendering.md), line 148.
- `selectRawExcerpt(body: String, separator: String) : String` — [Sources](../design/compositions/Sources.md), line 174.
- `siteBasePath(site: Configuring.Value) : String` — [Configuration](../design/compositions/Configuration.md), line 117.
- `siteOrigin(site: Configuring.Value) : String` — [Configuration](../design/compositions/Configuration.md), line 120.
- `sitemapXmlSource() : String` — [Syncpress application types and instances](../design/types.md), line 87.
- `syncpressCommandName(words: Commanding.Arguments) : String` — [Sessions](../design/compositions/Sessions.md), line 213.
- `syncpressCommandOperands(words: Commanding.Arguments) : Commanding.Arguments` — [Sessions](../design/compositions/Sessions.md), line 216.
- `syncpressCommandPort(words: Commanding.Arguments) : Number` — [Sessions](../design/compositions/Sessions.md), line 219.
- `syncpressCommandValid(words: Commanding.Arguments) : Flag` — [Sessions](../design/compositions/Sessions.md), line 210.
- `syncpressConfigSchema() : Configuring.Schema` — [Syncpress application types and instances](../design/types.md), line 81.
- `syncpressMisuse() : String` — [Sessions](../design/compositions/Sessions.md), line 225.
- `syncpressUsage() : String` — [Sessions](../design/compositions/Sessions.md), line 222.
- `targetKind(target: String) : String` — [Assets](../design/compositions/Assets.md), line 204.
- `textOr(value: Configuring.Value, otherwise: String) : String` — [Deployment](../design/compositions/Deployment.md), line 230.
- `trustedBodyPaths() : Templating.Paths` — [Rendering](../design/compositions/Rendering.md), line 154.
- `trustedLayoutPaths() : Templating.Paths` — [Syncpress application types and instances](../design/types.md), line 84.

## Views

_Views name reusable conditions. Multiple `where` blocks are alternatives._

### UTF-8 site settings document

Authored path: `fullSite.configuration.SettingsDocument`.
- Covered by [Build](../design/compositions/Build.md), line 161.
- Covered by [Configuration](../design/compositions/Configuration.md), line 24.

```view
UTF-8 site settings document — inputs (); outputs (file, text); bindings (root) — answers at most one (file, text)
  where
    Filing._named (name: "settings") has (root)
    Filing._at (path: "site.yaml", root) has (file)
    Filing._text (file) has (text)
```

### accepted configuration file

Authored path: `fullSite.configuration.AcceptedConfigFile`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 30.

```view
accepted configuration file — inputs (); outputs (file); bindings (root) — answers at most one (file)
  where
    Filing._named (name: "settings") has (root)
    Filing._at (path: "site.yaml", root) has (file)
    Configuring._accepted (subject: file)
```

### accepted deployment settings

Authored path: `fullSite.configuration.ConfiguredDeploy`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 37.

```view
accepted deployment settings — inputs (); outputs (deploy); bindings (file) — answers at most one (deploy)
  where
    view "accepted configuration file" has (file)
    Configuring._value (path: ["deploy"], subject: file) has (value: deploy)
```

### a required publication outcome is missing

Authored path: `fullSite.build.IncompletePublicationOutcome`.
- Covered by [Build](../design/compositions/Build.md), line 396.

```view
a required publication outcome is missing — inputs (); outputs (); bindings (producer, address, claim, path, file, node, deploy, enabled)
  where
    Routing._claims () has (address, owner: producer)
    path is addressOutputPath (address)
    claim is artifactClaimForOwner (owner: producer)
    no Manifesting._claim (claim, path, producer)
  where
    view "accepted deployment settings" has (deploy)
    enabled is deployFlag (deploy, key: "sitemap")
    enabled is among [true]
    view "accepted configuration file" has (file)
    Configuring._node (path: ["deploy", "sitemap"], subject: file) has (node)
    producer is routeOwnerForFile (file)
    claim is artifactClaimForNode (node)
    no Manifesting._claim (claim, path: "sitemap.xml", producer)
```

### authored content document file

Authored path: `fullSite.sources.ContentDocumentFile`.
- Covered by [Sources](../design/compositions/Sources.md), line 31.

```view
authored content document file — inputs (); outputs (file, path); bindings (root, matches) — answers any number of (file, path)
  where
    Filing._named (name: "content") has (root)
    Filing._under (prefix: "", root) has (file, path)
    matches is patternMatches (path, pattern: "**/*.{md,html}")
    matches is among [true]
```

### published content document

Authored path: `fullSite.sources.PublishedContentDocument`.
- Covered by [Sources](../design/compositions/Sources.md), line 68.

```view
published content document — inputs (); outputs (file, path, body, bodyLine, owner, data); bindings () — answers any number of (file, path, body, bodyLine, owner, data)
  where
    view "authored content document file" has (file, path)
    DocumentParsing._document (subject: file) has (body, bodyLine)
    Layering._present (subject: file)
    Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
    Layering._resolved (subject: file) has (values: data)
    owner is routeOwnerForFile (file)
```

### authored routed page

Authored path: `fullSite.sources.AuthoredRoutedPage`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 15.
- Covered by [Sources](../design/compositions/Sources.md), line 101.

```view
authored routed page — inputs (); outputs (file, path, body, bodyLine, owner, data, address); bindings () — answers any number of (file, path, body, bodyLine, owner, data, address)
  where
    view "published content document" has (body, bodyLine, data, file, owner, path)
    Routing._address (owner) has (address)
```

### a required render outcome is missing

Authored path: `fullSite.build.IncompleteRenderOutcome`.
- Covered by [Build](../design/compositions/Build.md), line 369.

```view
a required render outcome is missing — inputs (); outputs (); bindings (root, file, path, digest, producer, claim, subject, address, redirect, page, series, deploy, enabled, node)
  where
    Filing._named (name: "public") has (root)
    Filing._under (prefix: "", root) has (digest, file, path)
    producer is routeOwnerForFile (file)
    claim is artifactClaimForOwner (owner: producer)
    no Manifesting._claim (claim, path, producer) has (digest)
  where
    view "authored routed page" has (file)
    subject is pageSubjectForFile (file)
    no Referencing._finished (part: "layout", subject)
  where
    view "authored routed page" has (address, owner: producer)
    path is addressOutputPath (address)
    claim is artifactClaimForOwner (owner: producer)
    no Manifesting._claim (claim, path, producer)
  where
    Redirecting._all () has (from: address, redirect)
    producer is routeOwnerForRedirect (redirect)
    no Routing._owner (address) has (owner: producer)
  where
    Redirecting._all () has (from: address, redirect)
    producer is routeOwnerForRedirect (redirect)
    claim is artifactClaimForOwner (owner: producer)
    path is addressOutputPath (address)
    no Manifesting._claim (claim, path, producer)
  where Paginating._allSeries () has (paginated: false)
  where
    Paginating._allSeries () has (series)
    Paginating._pages (series) has (address, page)
    producer is routeOwnerForPage (page)
    no Routing._owner (address) has (owner: producer)
  where
    Paginating._allSeries () has (series)
    Paginating._pages (series) has (page)
    subject is pageSubjectForPage (page)
    no Referencing._finished (part: "layout", subject)
  where
    Paginating._allSeries () has (series)
    Paginating._pages (series) has (address, page)
    producer is routeOwnerForPage (page)
    claim is artifactClaimForOwner (owner: producer)
    path is addressOutputPath (address)
    no Manifesting._claim (claim, path, producer)
  where
    view "accepted deployment settings" has (deploy)
    enabled is deployFlag (deploy, key: "requireNotFound")
    enabled is among [true]
    no view "authored routed page" has (address: "/404.html")
  where
    view "accepted deployment settings" has (deploy)
    enabled is deployFlag (deploy, key: "nojekyll")
    enabled is among [true]
    view "accepted configuration file" has (file)
    Configuring._node (path: ["deploy", "nojekyll"], subject: file) has (node)
    producer is routeOwnerForFile (file)
    claim is artifactClaimForNode (node)
    no Manifesting._claim (claim, path: ".nojekyll", producer)
  where
    view "accepted deployment settings" has (deploy)
    enabled is hasConfiguredFeed (deploy)
    enabled is among [true]
    view "accepted configuration file" has (file)
    Configuring._node (path: ["deploy", "feed"], subject: file) has (node)
    producer is routeOwnerForFile (file)
    claim is artifactClaimForNode (node)
    path is feedField (deploy, key: "path")
    no Manifesting._claim (claim, path, producer)
```

### accepted Markdown settings

Authored path: `fullSite.configuration.ConfiguredMarkdown`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 36.

```view
accepted Markdown settings — inputs (); outputs (markdown); bindings (file) — answers at most one (markdown)
  where
    view "accepted configuration file" has (file)
    Configuring._value (path: ["markdown"], subject: file) has (value: markdown)
```

### a required source outcome is missing

Authored path: `fullSite.build.IncompleteSourceOutcome`.
- Covered by [Build](../design/compositions/Build.md), line 358.

```view
a required source outcome is missing — inputs (); outputs (); bindings (file, root, path, owner, body, markdown, separator, hasExcerpt, catalog)
  where
    Filing._named (name: "templates") has (root)
    Filing._under (prefix: "", root) has (path)
    no Templating._template (name: path)
  where
    view "authored content document file" has (file)
    no DocumentParsing._document (subject: file)
  where
    view "authored content document file" has (file)
    no Layering._present (subject: file)
  where
    view "published content document" has (owner)
    no Routing._address (owner)
  where
    view "authored routed page" has (body, file)
    view "accepted Markdown settings" has (markdown)
    separator is excerptSeparator (markdown)
    hasExcerpt is hasRawExcerpt (body, separator)
    hasExcerpt is among [true]
    no Converting._for (part: "excerpt", subject: file)
  where
    view "published content document" has (file)
    Cataloging._catalogs () has (catalog)
    no Cataloging._evaluated (catalog, item: file)
```

### accepted site settings

Authored path: `fullSite.configuration.SiteSettings`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 32.

```view
accepted site settings — inputs (); outputs (site, base); bindings (file) — answers at most one (site, base)
  where
    view "accepted configuration file" has (file)
    Configuring._value (path: ["site"], subject: file) has (value: site)
    base is siteBasePath (site)
```

### absolute address for (address)

Authored path: `fullSite.configuration.AbsoluteSiteUrl`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 43.
- Covered by [Deployment](../design/compositions/Deployment.md), line 51.
- Covered by [Deployment](../design/compositions/Deployment.md), line 88.
- Covered by [Deployment](../design/compositions/Deployment.md), line 131.
- Covered by [Deployment](../design/compositions/Deployment.md), line 152.
- Covered by [Rendering](../design/compositions/Rendering.md), line 34.

```view
absolute address for (address) — inputs (address); outputs (url); bindings (site, base, origin, configured) — answers at most one (url)
  where
    view "accepted site settings" has (base, site)
    configured is hasSiteOrigin (site)
    configured is among [true]
    origin is siteOrigin (site)
    url is projectAbsoluteSiteUrl (address, base, origin)
```

### accepted configuration has undeclared policy

Authored path: `fullSite.build.UndeclaredDomainPolicy`.
- Covered by [Build](../design/compositions/Build.md), line 344.

```view
accepted configuration has undeclared policy — inputs (); outputs (); bindings (file, name)
  where
    view "accepted configuration file" has (file)
    Configuring._entries (path: ["collections"], subject: file) has (key: name)
    no Cataloging._named (name)
  where
    view "accepted configuration file" has (file)
    Configuring._entries (path: ["deploy", "redirects"], subject: file) has (key: name)
    no Redirecting._redirect (from: name)
  where
    view "accepted configuration file" has (file)
    Configuring._entries (path: ["deploy", "pagination"], subject: file) has (key: name)
    no Paginating._series (name)
```

### accepted paths

Authored path: `fullSite.configuration.ConfiguredPaths`.
- Covered by [Build](../design/compositions/Build.md), line 170.
- Covered by [Configuration](../design/compositions/Configuration.md), line 35.

```view
accepted paths — inputs (); outputs (paths); bindings (file) — answers at most one (paths)
  where
    view "accepted configuration file" has (file)
    Configuring._value (path: ["paths"], subject: file) has (value: paths)
```

### configuration is complete

Authored path: `fullSite.build.ConfigurationComplete`.
- Covered by [Build](../design/compositions/Build.md), line 168.
- Covered by [Build](../design/compositions/Build.md), line 339.

```view
configuration is complete — inputs (); outputs (); bindings (place, file)
  where
    Locating._base ()
    Locating._named (name: "settings") has (place)
    Locating._place (place) has (contained: true, resolved: true)
    view "accepted configuration file" has (file)
    Filing._text (file)
    Diagnosing._clean () has (clean: true)
    Converting._profile (name: "markdown")
    Converting._profile (name: "verbatim")
    Transcoding._policy ()
    no view "accepted configuration has undeclared policy"
```

### relative body references in (source)

Authored path: `fullSite.assets.RelativeBodyReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 18.

```view
relative body references in (source) — inputs (source); outputs (producer, file, pagePath, reference, raw, role, status); bindings (subject, kind, root, matches) — answers any number of (producer, file, pagePath, reference, raw, role, status)
  where
    Referencing._source (source) has (part: "body", subject)
    Filing._named (name: "content") has (root)
    Filing._under (prefix: "", root) has (file, path: pagePath)
    subject is pageSubjectForFile (file)
    producer is routeOwnerForFile (file)
    Routing._address (owner: producer)
    matches is patternMatches (path: pagePath, pattern: "**/*.{md,html}")
    matches is among [true]
    DocumentParsing._document (subject: file)
    Layering._present (subject: file)
    Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
    Referencing._references (source) has (raw, reference, role)
    kind is targetKind (target: raw)
    kind is among ["relative"]
    Filing._resolution (address: raw, file) has (status)
```

### resolved local body references in (source)

Authored path: `fullSite.assets.ResolvedLocalBodyReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 33.

```view
resolved local body references in (source) — inputs (source); outputs (producer, file, pagePath, reference, raw, role, target, path, assetOwner); bindings (root) — answers any number of (producer, file, pagePath, reference, raw, role, target, path, assetOwner)
  where
    view "relative body references in (source)" with (source) has (file, pagePath, producer, raw, reference, role, status: "found")
    Filing._resolve (address: raw, file) has (path, target)
    Filing._named (name: "content") has (root)
    Filing._file (file: target) has (root)
    assetOwner is routeOwnerForFile (file: target)
```

### unrouted content assets in (source)

Authored path: `fullSite.assets.UnroutedContentBodyAsset`.
- Covered by [Assets](../design/compositions/Assets.md), line 39.

```view
unrouted content assets in (source) — inputs (source); outputs (producer, reference, raw, role, target, path, assetOwner); bindings () — answers any number of (producer, reference, raw, role, target, path, assetOwner)
  where
    view "resolved local body references in (source)" with (source) has (assetOwner, path, producer, raw, reference, role, target)
    no Routing._address (owner: assetOwner)
    no DocumentParsing._document (subject: target)
```

### copyable references in (source)

Authored path: `fullSite.assets.CopyableBodyAsset`.
- Covered by [Assets](../design/compositions/Assets.md), line 48.

```view
copyable references in (source) — inputs (source); outputs (producer, reference, raw, target, path, assetOwner); bindings (role, matches) — answers any number of (producer, reference, raw, target, path, assetOwner)
  where
    view "unrouted content assets in (source)" with (source) has (assetOwner, path, producer, raw, reference, role, target)
    role is among ["image-candidate", "source-candidate", "input-image", "poster", "media-source", "hyperlink", "download", "base", "link-resource", "media", "script", "frame", "embedded-resource", "track"]
  where
    view "unrouted content assets in (source)" with (source) has (assetOwner, path, producer, raw, reference, role: "image", target)
    matches is patternMatches (path, pattern: "**/*.{avif,gif,jpeg,jpg,png,webp}")
    matches is among [false]
```

### deployed address for (target)

Authored path: `fullSite.configuration.SiteUrl`.
- Covered by [Assets](../design/compositions/Assets.md), line 163.
- Covered by [Configuration](../design/compositions/Configuration.md), line 38.
- Covered by [Deployment](../design/compositions/Deployment.md), line 87.

```view
deployed address for (target) — inputs (target); outputs (url); bindings (base) — answers at most one (url)
  where
    view "accepted site settings" has (base)
    url is projectSiteUrl (base, target)
```

### deployment owner (owner) of (kind)

Authored path: `fullSite.deployment.DeploymentRouteOwner`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 170.

```view
deployment owner (owner) of (kind) — inputs (owner, kind); outputs (key); bindings (redirect, series, page) — answers at most one (key)
  where
    kind is among ["redirect"]
    Redirecting._all () has (from: key, redirect)
    owner is routeOwnerForRedirect (redirect)
  where
    kind is among ["pagination"]
    Paginating._allSeries () has (name: key, series)
    Paginating._pages (series) has (page)
    owner is routeOwnerForPage (page)
```

### deployment artifact (claim) from (producer) of (kind)

Authored path: `fullSite.deployment.DeploymentArtifactClaim`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 174.

```view
deployment artifact (claim) from (producer) of (kind) — inputs (producer, claim, kind); outputs (keys); bindings (key, file, node) — answers at most one (keys)
  where
    kind is among ["redirect", "pagination"]
    view "deployment owner (owner) of (kind)" with (kind, owner: producer) has (key)
    claim is artifactClaimForOwner (owner: producer)
    keys is deploymentFailureYamlPath (key, kind)
  where
    kind is among ["nojekyll", "feed", "sitemap"]
    view "accepted configuration file" has (file)
    producer is routeOwnerForFile (file)
    keys is deploymentFailureYamlPath (key: "", kind)
    Configuring._node (path: keys, subject: file) has (node)
    claim is artifactClaimForNode (node)
```

### display label for (owner)

Authored path: `fullSite.build.RouteOwnerLabel`.
- Covered by [Build](../design/compositions/Build.md), line 305.
- Covered by [Build](../design/compositions/Build.md), line 438.
- Covered by [Deployment](../design/compositions/Deployment.md), line 194.
- Covered by [Rendering](../design/compositions/Rendering.md), line 144.
- Covered by [Sources](../design/compositions/Sources.md), line 98.
- Covered by [Sources](../design/compositions/Sources.md), line 152.

```view
display label for (owner) — inputs (owner); outputs (label); bindings (file, redirect, from, series, name, page, number) — answers at most one (label)
  where
    Filing._files () has (file, path: label)
    owner is routeOwnerForFile (file)
  where
    Redirecting._all () has (from, redirect)
    owner is routeOwnerForRedirect (redirect)
    label is redirectDisplayLabel (from)
  where
    Paginating._allSeries () has (name, series)
    Paginating._pages (series) has (number, page)
    owner is routeOwnerForPage (page)
    label is paginationSourcePath (name, number)
```

### final canonical site references

Authored path: `fullSite.assets.FinalLayoutAbsoluteReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 181.

```view
final canonical site references — inputs (); outputs (raw); bindings (file, page, series, subject, source, kind) — answers any number of (raw)
  where
    view "authored routed page" has (file)
    subject is pageSubjectForFile (file)
    Referencing._finished (part: "layout", subject) has (source)
    Referencing._references (source) has (raw)
    kind is targetKind (target: raw)
    kind is among ["absolute"]
  where
    Paginating._allSeries () has (series)
    Paginating._pages (series) has (page)
    subject is pageSubjectForPage (page)
    Referencing._finished (part: "layout", subject) has (source)
    Referencing._references (source) has (raw)
    kind is targetKind (target: raw)
    kind is among ["absolute"]
```

### input to (owner)

Authored path: `fullSite.build.InspectionInput`.
- Covered by [Build](../design/compositions/Build.md), line 449.

```view
input to (owner) — inputs (owner); outputs (input); bindings (file, subject) — answers any number of (input)
  where
    view "display label for (owner)" with (owner)
    view "accepted configuration file" has (file)
    Filing._file (file) has (path: input)
  where view "authored routed page" has (owner, path: input)
  where
    view "authored routed page" has (file, owner)
    subject is pageSubjectForFile (file)
    Templating._subjectTree (part: "layout", subject) has (used: input)
  where
    view "authored routed page" has (file, owner)
    subject is pageSubjectForFile (file)
    Templating._subjectTree (part: "body", subject) has (used: input)
```

### inspection owner for (target)

Authored path: `fullSite.build.InspectionOwner`.
- Covered by [Build](../design/compositions/Build.md), line 307.

```view
inspection owner for (target) — inputs (target); outputs (owner); bindings (root, file) — answers at most one (owner)
  where Routing._owner (address: target) has (owner)
  where
    no Routing._owner (address: target)
    Filing._named (name: "content") has (root)
    Filing._at (path: target, root) has (file)
    DocumentParsing._document (subject: file)
    owner is routeOwnerForFile (file)
```

### invalid Atom entry in (catalog)

Authored path: `fullSite.deployment.InvalidFeedEntry`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 44.

```view
invalid Atom entry in (catalog) — inputs (catalog); outputs (item); bindings (card, address, updated) — answers any number of (item)
  where
    Cataloging._entries (catalog) has (card, item)
    address is cardAddress (card)
    no Routing._owner (address)
  where
    Cataloging._entries (catalog) has (card, item)
    address is cardAddress (card)
    Routing._owner (address)
    updated is feedEntryUpdated (card)
    updated is among [""]
```

### invalid rendering selection for (file)

Authored path: `fullSite.rendering.InvalidPageSelection`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 20.

```view
invalid rendering selection for (file) — inputs (file); outputs (code, detail); bindings (path, data, valid) — answers at most one (code, detail)
  where
    Filing._file (file) has (path)
    Layering._resolved (subject: file) has (values: data)
    valid is pageSelectionValid (data, path)
    valid is among [false]
    code is pageSelectionError (data, path)
    detail is pageSelectionErrorDetail (data, path)
```

### layer row for document file (file)

Authored path: `fullSite.sources.DocumentLayerRow`.
- Covered by [Sources](../design/compositions/Sources.md), line 43.

```view
layer row for document file (file) — inputs (file); outputs (rank, values); bindings (configFile, entry, pattern, matches, path) — answers any number of (rank, values)
  where
    Filing._file (file) has (path)
    view "accepted configuration file" has (file: configFile)
    Configuring._items (path: ["defaults"], subject: configFile) has (index: rank, value: entry)
    pattern is defaultRuleMatch (entry)
    matches is patternMatches (path, pattern)
    matches is among [true]
    values is defaultRuleValues (entry)
  where
    DocumentParsing._document (subject: file) has (attributes: values)
    rank is frontMatterRank
```

### missing canonical site references

Authored path: `fullSite.assets.MissingAbsoluteReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 185.

```view
missing canonical site references — inputs (); outputs (missingPath); bindings (raw, address, path) — answers any number of (missingPath)
  where
    view "final canonical site references" has (raw)
    address is absoluteReferenceAddress (target: raw)
    path is absoluteReferenceOutputPath (target: raw)
    no Routing._owner (address)
    no Manifesting._intent (path)
    missingPath is absoluteReferencePath (target: raw)
```

### publication place

Authored path: `fullSite.build.PublicationPlace`.
- Covered by [Build](../design/compositions/Build.md), line 180.
- Covered by [Build](../design/compositions/Build.md), line 213.
- Covered by [Build](../design/compositions/Build.md), line 350.

```view
publication place — inputs (); outputs (place, destination, contained, resolved); bindings () — answers at most one (place, destination, contained, resolved)
  where
    Locating._named (name: "publication") has (place)
    Locating._place (place) has (contained, real: destination, resolved)
```

### overlapping staging pair

Authored path: `fullSite.build.OverlappingStagingPair`.
- Covered by [Build](../design/compositions/Build.md), line 199.
- Covered by [Build](../design/compositions/Build.md), line 354.
- Covered by [Build](../design/compositions/Build.md), line 434.

```view
overlapping staging pair — inputs (); outputs (place, other, path, otherPath); bindings () — answers any number of (place, other, path, otherPath)
  where
    Locating._named (name: "settings") has (place)
    Locating._named (name: "content") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "settings") has (place)
    Locating._named (name: "templates") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "settings") has (place)
    Locating._named (name: "public") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "settings") has (place)
    view "publication place" has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "content") has (place)
    Locating._named (name: "templates") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "content") has (place)
    Locating._named (name: "public") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "content") has (place)
    view "publication place" has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "templates") has (place)
    Locating._named (name: "public") has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "templates") has (place)
    view "publication place" has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
  where
    Locating._named (name: "public") has (place)
    view "publication place" has (place: other)
    Locating._overlapping (other, place) has (overlapping: true)
    Locating._place (place) has (path)
    Locating._place (place: other) has (path: otherPath)
```

### pagination configuration for (name)

Authored path: `fullSite.deployment.PaginationEntryMeta`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 98.

```view
pagination configuration for (name) — inputs (name); outputs (collection, templateName, title); bindings (file, entry) — answers at most one (collection, templateName, title)
  where
    view "accepted configuration file" has (file)
    Configuring._entries (path: ["deploy", "pagination"], subject: file) has (key: name, value: entry)
    collection is paginationField (entry, key: "collection")
    templateName is paginationField (entry, key: "template")
    title is paginationField (entry, key: "title")
```

### pagination page for (subject)

Authored path: `fullSite.deployment.DeploymentPageSubject`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 182.

```view
pagination page for (subject) — inputs (subject); outputs (page, name, address); bindings (series) — answers at most one (page, name, address)
  where
    Paginating._allSeries () has (name, series)
    Paginating._pages (series) has (address, page)
    subject is pageSubjectForPage (page)
```

### render outputs are complete

Authored path: `fullSite.build.RenderOutputsComplete`.
- Covered by [Build](../design/compositions/Build.md), line 367.

```view
render outputs are complete — inputs (); outputs (); bindings ()
  where
    no Manifesting._open ()
    no view "a required render outcome is missing"
```

### source roots are ready with publication (publishing)

Authored path: `fullSite.build.SourcesRootsReady`.
- Covered by [Build](../design/compositions/Build.md), line 221.
- Covered by [Build](../design/compositions/Build.md), line 348.

```view
source roots are ready with publication (publishing) — inputs (publishing); outputs (); bindings (settings, content, templates, publicPlace)
  where
    publishing is among [true]
    view "publication place"
    Locating._named (name: "settings") has (place: settings)
    Locating._place (place: settings) has (contained: true, resolved: true)
    Locating._named (name: "content") has (place: content)
    Locating._place (place: content) has (contained: true, resolved: true)
    Locating._named (name: "templates") has (place: templates)
    Locating._place (place: templates) has (contained: true, resolved: true)
    Locating._named (name: "public") has (place: publicPlace)
    Locating._place (place: publicPlace) has (contained: true, resolved: true)
    no view "overlapping staging pair"
    Filing._named (name: "content")
    Filing._named (name: "templates")
    Filing._named (name: "public")
  where
    publishing is among [false]
    Locating._named (name: "settings") has (place: settings)
    Locating._place (place: settings) has (contained: true, resolved: true)
    Locating._named (name: "content") has (place: content)
    Locating._place (place: content) has (contained: true, resolved: true)
    Locating._named (name: "templates") has (place: templates)
    Locating._place (place: templates) has (contained: true, resolved: true)
    Locating._named (name: "public") has (place: publicPlace)
    Locating._place (place: publicPlace) has (contained: true, resolved: true)
    no view "overlapping staging pair"
    Filing._named (name: "content")
    Filing._named (name: "templates")
    Filing._named (name: "public")
```

### sources and indexes are complete with publication (publishing)

Authored path: `fullSite.build.SourcesIndexComplete`.
- Covered by [Build](../design/compositions/Build.md), line 224.
- Covered by [Build](../design/compositions/Build.md), line 357.

```view
sources and indexes are complete with publication (publishing) — inputs (publishing); outputs (); bindings ()
  where
    view "source roots are ready with publication (publishing)" with (publishing)
    no view "a required source outcome is missing"
```

### unrecorded missing canonical reference

Authored path: `fullSite.assets.UnrecordedMissingAbsoluteReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 196.
- Covered by [Build](../design/compositions/Build.md), line 402.

```view
unrecorded missing canonical reference — inputs (); outputs (missingPath); bindings () — answers any number of (missingPath)
  where
    view "missing canonical site references" has (missingPath)
    no Diagnosing._for (source: missingPath) has (code: "MISSING_OUTPUT_REFERENCE", severity: "warning")
```

### publication gate is ready

Authored path: `fullSite.build.PublicationGateReady`.
- Covered by [Build](../design/compositions/Build.md), line 266.
- Covered by [Build](../design/compositions/Build.md), line 390.

```view
publication gate is ready — inputs (); outputs (); bindings ()
  where
    Manifesting._phase () has (phase: "SEALED")
    Diagnosing._clean () has (clean: true)
    view "configuration is complete"
    view "source roots are ready with publication (publishing)" with (publishing: true)
    view "sources and indexes are complete with publication (publishing)" with (publishing: true)
    view "render outputs are complete"
    Installing._destination ()
    no view "a required publication outcome is missing"
    no Referencing._allUnanswered (part: "layout")
    no view "unrecorded missing canonical reference"
```

### raster image references in (source)

Authored path: `fullSite.assets.RasterBodyAssetReference`.
- Covered by [Assets](../design/compositions/Assets.md), line 42.

```view
raster image references in (source) — inputs (source); outputs (producer, reference, raw, target, path, assetOwner); bindings (matches) — answers any number of (producer, reference, raw, target, path, assetOwner)
  where
    view "unrouted content assets in (source)" with (source) has (assetOwner, path, producer, raw, reference, role: "image", target)
    matches is patternMatches (path, pattern: "**/*.{avif,gif,jpeg,jpg,png,webp}")
    matches is among [true]
```

### render gate is ready

Authored path: `fullSite.build.RenderGateReady`.
- Covered by [Build](../design/compositions/Build.md), line 234.
- Covered by [Build](../design/compositions/Build.md), line 386.

```view
render gate is ready — inputs (); outputs (); bindings ()
  where
    Manifesting._phase () has (phase: "OPEN")
    view "render outputs are complete"
```

### rendering selection for (file)

Authored path: `fullSite.rendering.PageRenderingSelection`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 16.

```view
rendering selection for (file) — inputs (file); outputs (profileName, templateName); bindings (path, data, valid) — answers at most one (profileName, templateName)
  where
    Filing._file (file) has (path)
    Layering._resolved (subject: file) has (values: data)
    valid is pageSelectionValid (data, path)
    valid is among [true]
    profileName is selectPageProfile (data, path)
    templateName is selectPageTemplate (data)
```

### responsive body image awaiting an answer

Authored path: `fullSite.assets.ResponsiveBodyImageEmbedding`.
- Covered by [Assets](../design/compositions/Assets.md), line 91.
- Covered by [Assets](../design/compositions/Assets.md), line 133.

```view
responsive body image awaiting an answer — inputs (); outputs (producer, reference, raw, target, path, assetOwner, original); bindings (source, kind) — answers any number of (producer, reference, raw, target, path, assetOwner, original)
  where
    Referencing._allUnanswered (part: "body") has (reference, source)
    Referencing._reference (reference) has (raw, role: "image")
    kind is targetKind (target: raw)
    kind is among ["relative"]
    view "raster image references in (source)" with (source) has (assetOwner, path, producer, raw, reference, target)
    whether Transcoding._original (subject: target) has (original)
```

### route owner (owner) comes from a redirect

Authored path: `fullSite.deployment.RedirectRouteOwner`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 148.

```view
route owner (owner) comes from a redirect — inputs (owner); outputs (from, to, targetKind); bindings (redirect) — answers at most one (from, to, targetKind)
  where
    Redirecting._all () has (from, redirect, targetKind, to)
    owner is routeOwnerForRedirect (redirect)
```

### sitemap entry at (address)

Authored path: `fullSite.deployment.SitemapPage`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 150.

```view
sitemap entry at (address) — inputs (address); outputs (url); bindings (owner) — answers at most one (url)
  where
    Routing._owner (address) has (owner)
    no Routing._owner (address: "/404.html") has (owner)
    no view "route owner (owner) comes from a redirect" with (owner)
    view "absolute address for (address)" with (address) has (url)
```

### the Syncpress command represented by words (words)

Authored path: `fullSite.sessions.SyncpressCommand`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 148.

```view
the Syncpress command represented by words (words) — inputs (words); outputs (name, operands, port); bindings (valid) — answers at most one (name, operands, port)
  where
    valid is syncpressCommandValid (words)
    valid is among [true]
    name is syncpressCommandName (words)
    operands is syncpressCommandOperands (words)
    port is syncpressCommandPort (words)
```

## Formers

_Formers name result shapes evaluated when asked. The source former owns_
_the authored explanation; this section records the generated shape._

### Atom context for (catalog) and (link)

Authored path: `fullSite.deployment.FeedRenderContext`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 54.

```former
Former "Atom context for (catalog) and (link)" — inputs (catalog, link, title, subtitle); bindings (card, address, url, entryTitle, updated, summary); promises exactly one record — forms:
  a record of
    entries: each Cataloging._entries (catalog) has (card)
      where address is cardAddress (card)
      where view "absolute address for (address)" with (address) has (url)
      where entryTitle is cardTitle (card)
      where updated is feedEntryUpdated (card)
      where summary is cardSummary (card)
      form a record of
        summary
        title: entryTitle
        updated
        url
    link
    subtitle
    title
    updated: the updated of the first Cataloging._entries (catalog) has (card)
      where updated is feedEntryUpdated (card)
      arranged by updated, descending
```

### body Liquid context for (file)

Authored path: `fullSite.rendering.PageBodyRenderContext`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 29.

```former
Former "body Liquid context for (file)" — inputs (file); bindings (site, collections, path, data, url, canonicalUrl, owner); promises exactly one record — forms:
  a record of
    where view "accepted site settings" has (site)
    where Cataloging._record () has (catalogs: collections)
    where Filing._file (file) has (path)
    where Layering._resolved (subject: file) has (values: data)
    where owner is routeOwnerForFile (file)
    where Routing._address (owner) has (address: url)
    where whether view "absolute address for (address)" with (address: url) has (url: canonicalUrl)
    collections
    page: a record of
      canonicalUrl
      data
      source: a record of
        path
      url
    site
```

### body context for catalog (catalog) slice (items)

Authored path: `fullSite.deployment.PaginationItems`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 119.

```former
Former "body context for catalog (catalog) slice (items)" — inputs (catalog, items); bindings (item, card, url, title); promises exactly one record — forms:
  a record of
    items: each Cataloging._entries (catalog) has (card, item)
      where item is among items
      where url is cardAddress (card)
      where title is cardTitle (card)
      form a record of
        title
        url
```

### complete layer list for (file)

Authored path: `fullSite.sources.DocumentLayerSpecs`.
- Covered by [Sources](../design/compositions/Sources.md), line 51.

```former
Former "complete layer list for (file)" — inputs (file); bindings (rank, values); promises exactly one record — forms:
  each view "layer row for document file (file)" with (file) has (rank, values)
    form a record of
      rank
      values
```

### layout Liquid context for (file)

Authored path: `fullSite.rendering.PageLayoutRenderContext`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 63.

```former
Former "layout Liquid context for (file)" — inputs (file); bindings (site, collections, path, data, url, canonicalUrl, owner, subject, content); promises exactly one record — forms:
  a record of
    where view "accepted site settings" has (site)
    where Cataloging._record () has (catalogs: collections)
    where Filing._file (file) has (path)
    where Layering._resolved (subject: file) has (values: data)
    where owner is routeOwnerForFile (file)
    where Routing._address (owner) has (address: url)
    where whether view "absolute address for (address)" with (address: url) has (url: canonicalUrl)
    where subject is pageSubjectForFile (file)
    where Referencing._finished (part: "body", subject) has (text: content)
    collections
    page: a record of
      canonicalUrl
      content
      data
      source: a record of
        path
      url
    site
```

### layout context for pagination page (page)

Authored path: `fullSite.deployment.PaginationRenderContext`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 126.

```former
Former "layout context for pagination page (page)" — inputs (page, items, content); bindings (name, collection, title, catalog, site, collections, address, canonicalUrl, number, total, previous, next, path, item, card); promises exactly one record — forms:
  a record of
    where Paginating._page (page) has (address, name, number, total)
    where whether Paginating._page (page) has (previous)
    where whether Paginating._page (page) has (next)
    where view "pagination configuration for (name)" with (name) has (collection, title)
    where Cataloging._named (name: collection) has (catalog)
    where view "accepted site settings" has (site)
    where Cataloging._record () has (catalogs: collections)
    where whether view "absolute address for (address)" with (address) has (url: canonicalUrl)
    where path is paginationSourcePath (name, number)
    collections
    page: a record of
      canonicalUrl
      content
      data: a record of
        description: ""
        section: "Collection page"
        title
      source: a record of
        path
      url: address
    pagination: a record of
      collection
      current: number
      items: the distinct card of each Cataloging._entries (catalog) has (card, item)
        where item is among items
      next
      pages: total
      previous
    site
```

### ordered item identities of catalog (catalog)

Authored path: `fullSite.deployment.CatalogItemIds`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 106.

```former
Former "ordered item identities of catalog (catalog)" — inputs (catalog); bindings (item); promises exactly one record — forms:
  the distinct item of each Cataloging._entries (catalog) has (item)
```

### publication card for (file)

Authored path: `fullSite.sources.PublicationCard`.
- Covered by [Sources](../design/compositions/Sources.md), line 124.
- Covered by [Sources](../design/compositions/Sources.md), line 131.

```former
Former "publication card for (file)" — inputs (file); bindings (path, address, data, excerpt, owner); promises exactly one record — forms:
  a record of
    where Filing._file (file) has (path)
    where Layering._resolved (subject: file) has (values: data)
    where owner is routeOwnerForFile (file)
    where Routing._address (owner) has (address)
    where whether Converting._for (part: "excerpt", subject: file) has (output: excerpt)
    data
    excerpt
    source: a record of
      path
    url: address
```

### sealed installation tree

Authored path: `fullSite.build.InstallableTree`.
- Covered by [Build](../design/compositions/Build.md), line 267.
- Covered by [Build](../design/compositions/Build.md), line 294.

```former
Former "sealed installation tree" — inputs (); bindings (path, content); promises exactly one record — forms:
  each Manifesting._entries () has (content, path)
    form a record of
      content
      path
```

### site build summary

Authored path: `fullSite.build.SiteBuildSummary`.
- Covered by [Build](../design/compositions/Build.md), line 62.
- Covered by [Build](../design/compositions/Build.md), line 293.
- Covered by [Build](../design/compositions/Build.md), line 444.

```former
Former "site build summary" — inputs (); bindings (file, site, paths, deploy, markdown, extensions, raw, headingIds, separator, widths, formats, rank, entry, match, values, name, selector, direction, sort, condition, destination, text, severity, code, message, source, line, column, owner, inputFile); promises exactly one record — forms:
  a record of
    where whether Installing._destination () has (destination)
    where whether view "accepted configuration file" has (file)
    where Diagnosing._rendered () has (text)
    destination
    diagnosis: a record of
      text
    diagnostics: each Diagnosing._all () has (code, column, line, message, severity, source)
      form a record of
        code
        column
        line
        message
        severity
        source
    files: the count of Filing._files () has (file: inputFile)
    pages: the count of Routing._claims () has (owner)
    policy: a record of
      where whether Configuring._value (path: ["site"], subject: file) has (value: site)
      where whether Configuring._value (path: ["paths"], subject: file) has (value: paths)
      where whether Configuring._value (path: ["deploy"], subject: file) has (value: deploy)
      where whether Configuring._value (path: ["markdown"], subject: file) has (value: markdown)
      where separator is excerptSeparator (markdown)
      where whether Converting._profile (name: "markdown") has (extensions, headingIds, raw)
      where whether Transcoding._policy () has (formats, widths)
      collections: each Cataloging._catalogs () has (condition, direction, name, selector, sort)
        form a record of
          condition
          direction
          match: selector
          name
          sort
      defaults: each Configuring._items (path: ["defaults"], subject: file) has (index: rank, value: entry)
        where match is defaultRuleMatch (entry)
        where values is defaultRuleValues (entry)
        form a record of
          index: rank
          match
          values
      deploy
      images: a record of
        formats
        widths
      markdown: a record of
        excerptSeparator: separator
        extensions
        headingIds
        raw
      paths
      site
```

### site inspection for (owner)

Authored path: `fullSite.build.SiteInspection`.
- Covered by [Build](../design/compositions/Build.md), line 306.
- Covered by [Build](../design/compositions/Build.md), line 452.

```former
Former "site inspection for (owner)" — inputs (owner); bindings (route, file, root, input, path, digest, name, template, used, layer, rank, values, leaf, number, state, subject, body, layout, conversion, profile, catalog, index, claim, medium, address, claimant, ownerLabel, diagnostic, severity, code, message, source, line, column, relatedSource, relatedLine, relatedColumn, note); promises exactly one record — forms:
  a record of
    claims: each Routing._claims () has (address, owner: claimant)
      where view "display label for (owner)" with (owner: claimant) has (label: ownerLabel)
      form a record of
        address
        owner: ownerLabel
    dependencies: a record of
      inputs: each view "input to (owner)" with (owner) has (input)
        form a record of
          input
      reason: null
      state: "observed"
    diagnostics: each Diagnosing._all () has (code, column, diagnostic, line, message, severity, source)
      form a record of
        code
        column
        line
        message
        related: each Diagnosing._related (diagnostic) has (column: relatedColumn, line: relatedLine, note, source: relatedSource)
          form a record of
            column: relatedColumn
            line: relatedLine
            note
            source: relatedSource
        severity
        source
    layers: each Filing._files () has (file, path, root)
      where Filing._root (root) has (name: "content")
      where owner is routeOwnerForFile (file)
      where Layering._layers (subject: file) has (layer, rank, values)
      form a record of
        layer
        rank
        values
    memberships: each Filing._files () has (file, path, root)
      where Filing._root (root) has (name: "content")
      where owner is routeOwnerForFile (file)
      where Cataloging._membership (item: file) has (catalog, name)
      where Cataloging._position (catalog, item: file) has (index)
      form a record of
        collection: catalog
        index
        name
    origins: each Filing._files () has (file, path, root)
      where Filing._root (root) has (name: "content")
      where owner is routeOwnerForFile (file)
      where Layering._leafOrigins (subject: file) has (layer, path: leaf, rank)
      form a record of
        layer
        path: leaf
        rank
    outputs: each Manifesting._byProducer (producer: owner) has (claim, digest, medium, path)
      form a record of
        claim
        digest
        medium
        path
    rendering: a record of
      where whether Manifesting._latestAttempt (producer: owner) has (attempt: number, state)
      attempt: number
      body: the body of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where subject is pageSubjectForFile (file)
        where Referencing._finished (part: "body", subject) has (text: body)
      layout: the layout of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where subject is pageSubjectForFile (file)
        where Referencing._finished (part: "layout", subject) has (text: layout)
      state
    renderings: each Filing._files () has (file, path, root)
      where Filing._root (root) has (name: "content")
      where owner is routeOwnerForFile (file)
      where Converting._for (part: "body", subject: file) has (conversion, digest, profile)
      form a record of
        conversion
        digest
        profile
    route: a record of
      where whether Routing._address (owner) has (address: route)
      address: route
    source: a record of
      digest: the digest of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where Filing._file (file) has (digest)
      path: the path of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
    template: a record of
      digest: the digest of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where view "rendering selection for (file)" with (file) has (templateName: name)
        where Templating._template (name) has (digest)
      name: the name of the first Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where view "rendering selection for (file)" with (file) has (templateName: name)
      tree: the distinct used of each Filing._files () has (file, path, root)
        where Filing._root (root) has (name: "content")
        where owner is routeOwnerForFile (file)
        where view "rendering selection for (file)" with (file) has (templateName: name)
        where Templating._template (name) has (template)
        where Templating._tree (template) has (used)
```

### sitemap context in route order

Authored path: `fullSite.deployment.SitemapUrls`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 153.

```former
Former "sitemap context in route order" — inputs (); bindings (address, url); promises exactly one record — forms:
  a record of
    urls: each Routing._claims () has (address)
      where view "sitemap entry at (address)" with (address) has (url)
      form a record of
        url
```

## Reactions

### DeliverFaultToAsker

```reaction
when any action is faulted, not asked by DeliverFaultToAsker
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respondFramework (error: "INTERNAL_ERROR", requestId)
```

### DeliverRefusalToAsker

```reaction
when any action is refused (message), except RequestBoundary
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respond (error: message, requestId)
```

### fullSite.assets.AnswerCopiedBodyAssets

Authored path: `fullSite.assets.AnswerCopiedBodyAssets`.
- Covered by [Assets](../design/compositions/Assets.md), line 69.

```reaction
when Manifesting.intend (claim, path, producer, status: "staged")
where
  Referencing._allUnanswered (part: "body") has (reference, source)
  Referencing._reference (reference) has (raw)
  kind is targetKind (target: raw)
  kind is among ["relative"]
  view "copyable references in (source)" with (source) has (assetOwner, path, producer, raw, reference)
  claim is artifactClaimForOwner (owner: assetOwner)
  projected is outputPathAddress (path)
  address is retargetReference (original: raw, replacement: projected)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
then
  Referencing.resolve (form: "address", reference, value: address)
```

### fullSite.assets.AnswerDeclaredEmbeddings

Authored path: `fullSite.assets.AnswerDeclaredEmbeddings`.
- Covered by [Assets](../design/compositions/Assets.md), line 124.

```reaction
when Embedding.declare (subject: reference, completed: true, embedding, status: "declared")
where
  Embedding._markup (embedding) has (markup)
then
  Referencing.resolve (form: "markup", reference, value: markup)
```

### fullSite.assets.AnswerProvidedEmbeddings

Authored path: `fullSite.assets.AnswerProvidedEmbeddings`.
- Covered by [Assets](../design/compositions/Assets.md), line 126.

```reaction
when Embedding.provideCandidate (embedding, completed: true, status: "provided")
where
  Embedding._embedding (embedding) has (subject: reference)
  Embedding._markup (embedding) has (markup)
then
  Referencing.resolve (form: "markup", reference, value: markup)
```

### fullSite.assets.DeclareRasterEmbeddings

Authored path: `fullSite.assets.DeclareRasterEmbeddings`.
- Covered by [Assets](../design/compositions/Assets.md), line 106.

```reaction
when Manifesting.intend (claim, path, producer, status: "staged")
where
  view "responsive body image awaiting an answer" has (assetOwner, original, path, producer, raw, reference, target)
  claim is artifactClaimForOwner (owner: assetOwner)
  Manifesting._openFor (producer)
  Transcoding._original (subject: target) has (format: originalFormat, height, original, width)
  Referencing._reference (reference) has (attributes, label: alternative)
  fallback is outputPathAddress (path)
  address is retargetReference (original: raw, replacement: fallback)
  earlier, Transcoding.generateRenditions (original, derived: expects, status: "generated")
then
  Embedding.declare (alternative, attributes, expects, height, original: address, originalFormat, subject: reference, width)
```

### fullSite.assets.DiagnoseEmbeddingDeclarationFailures

Authored path: `fullSite.assets.DiagnoseEmbeddingDeclarationFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 143.

```reaction
when Embedding.declare (subject: reference, code, detail, status: "invalid")
where
  view "responsive body image awaiting an answer" has (producer, reference)
  view "authored routed page" has (owner: producer, path)
then
  Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path)
```

### fullSite.assets.DiagnoseEmbeddingDeclarationFailures#2

Authored path: `fullSite.assets.DiagnoseEmbeddingDeclarationFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 143.

```reaction
when Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path), asked by fullSite.assets.DiagnoseEmbeddingDeclarationFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseEmbeddingOfferFailures

Authored path: `fullSite.assets.DiagnoseEmbeddingOfferFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 145.

```reaction
when Embedding.provideCandidate (embedding, code, detail, status: "invalid")
where
  Embedding._embedding (embedding) has (subject: reference)
  view "responsive body image awaiting an answer" has (producer, reference)
  view "authored routed page" has (owner: producer, path)
then
  Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path)
```

### fullSite.assets.DiagnoseEmbeddingOfferFailures#2

Authored path: `fullSite.assets.DiagnoseEmbeddingOfferFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 145.

```reaction
when Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path), asked by fullSite.assets.DiagnoseEmbeddingOfferFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:asset

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "unrouted content assets in (source)" with (source) has (path: assetPath, raw)
  route is outputPathAddress (path: assetPath)
  address is retargetReference (original: raw, replacement: route)
  address is among [""]
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The asset reference cannot be rewritten safely.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:asset#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The asset reference cannot be rewritten safely.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:asset
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:invalid

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "relative body references in (source)" with (source) has (status: "invalid")
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The local reference is not a valid address.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:invalid#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The local reference is not a valid address.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:invalid
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:missing

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "relative body references in (source)" with (source) has (raw, status: "missing")
  address is prospectiveLocalReferenceAddress (sourcePath: path, target: raw)
  address is among [""]
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The missing local reference cannot be projected.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:missing#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The missing local reference cannot be projected.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:missing
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:outside

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "relative body references in (source)" with (source) has (status: "outside")
then
  Diagnosing.report (code: "OUTSIDE_LOCAL_REFERENCE", message: "A local reference escapes the content root.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:outside#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "OUTSIDE_LOCAL_REFERENCE", message: "A local reference escapes the content root.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:outside
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:routed

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "resolved local body references in (source)" with (source) has (assetOwner, raw)
  Routing._address (owner: assetOwner) has (address: route)
  address is retargetReference (original: raw, replacement: route)
  address is among [""]
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The routed reference cannot be rewritten safely.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:routed#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The routed reference cannot be rewritten safely.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:routed
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:unpublished

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Referencing.scan (part: "body", subject, source)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "resolved local body references in (source)" with (source) has (assetOwner, raw, target)
  no Routing._address (owner: assetOwner)
  DocumentParsing._document (subject: target)
  address is prospectiveLocalReferenceAddress (sourcePath: path, target: raw)
  address is among [""]
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The unpublished document reference cannot be projected.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyReferences:unpublished#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 22.
- Covered by [Assets](../design/compositions/Assets.md), line 72.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The unpublished document reference cannot be projected.", scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyReferences:unpublished
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseInvalidBodyResolutions

Authored path: `fullSite.assets.DiagnoseInvalidBodyResolutions`.
- Covered by [Assets](../design/compositions/Assets.md), line 77.

```reaction
when Referencing.resolve (code, detail, part: "body", status: "invalid", subject)
where
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
then
  Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseInvalidBodyResolutions#2

Authored path: `fullSite.assets.DiagnoseInvalidBodyResolutions`.
- Covered by [Assets](../design/compositions/Assets.md), line 77.

```reaction
when Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: path), asked by fullSite.assets.DiagnoseInvalidBodyResolutions
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:authored-invalid-absolute

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Referencing.scan (part: "layout", subject, source)
where
  Referencing._references (source) has (raw)
  kind is targetKind (target: raw)
  kind is among ["absolute"]
  view "deployed address for (target)" with (target: raw) has (url: "")
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:authored-invalid-absolute#2

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL.", scope: "references", severity: "error", source: path, diagnostic), asked by fullSite.assets.DiagnoseLayoutReferenceErrors:authored-invalid-absolute
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:authored-relative

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Referencing.scan (part: "layout", subject, source)
where
  Referencing._references (source) has (raw)
  kind is targetKind (target: raw)
  kind is among ["relative"]
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
then
  Diagnosing.report (code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative.", scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:authored-relative#2

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Diagnosing.report (code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative.", scope: "references", severity: "error", source: path, diagnostic), asked by fullSite.assets.DiagnoseLayoutReferenceErrors:authored-relative
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-invalid-absolute

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Referencing.scan (part: "layout", subject, source)
where
  Referencing._references (source) has (raw)
  kind is targetKind (target: raw)
  kind is among ["absolute"]
  view "deployed address for (target)" with (target: raw) has (url: "")
  Paginating._allSeries () has (series)
  Paginating._pages (series) has (page)
  subject is pageSubjectForPage (page)
then
  Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL.", scope: "references", severity: "error", source: "site.yaml")
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-invalid-absolute#2

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Diagnosing.report (code: "INVALID_LOCAL_REFERENCE", message: "The layout reference is not a canonical site URL.", scope: "references", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-invalid-absolute
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-relative

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Referencing.scan (part: "layout", subject, source)
where
  Referencing._references (source) has (raw)
  kind is targetKind (target: raw)
  kind is among ["relative"]
  Paginating._allSeries () has (series)
  Paginating._pages (series) has (page)
  subject is pageSubjectForPage (page)
then
  Diagnosing.report (code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative.", scope: "references", severity: "error", source: "site.yaml")
```

### fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-relative#2

Authored path: `fullSite.assets.DiagnoseLayoutReferenceErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 164.

```reaction
when Diagnosing.report (code: "RELATIVE_LAYOUT_REFERENCE", message: "Layout references must not be relative.", scope: "references", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.assets.DiagnoseLayoutReferenceErrors:pagination-relative
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutResolutionErrors:authored

Authored path: `fullSite.assets.DiagnoseLayoutResolutionErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 170.

```reaction
when Referencing.resolve (code, detail, part: "layout", status: "invalid", subject)
where
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
then
  Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: path)
```

### fullSite.assets.DiagnoseLayoutResolutionErrors:authored#2

Authored path: `fullSite.assets.DiagnoseLayoutResolutionErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 170.

```reaction
when Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: path, diagnostic), asked by fullSite.assets.DiagnoseLayoutResolutionErrors:authored
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseLayoutResolutionErrors:pagination

Authored path: `fullSite.assets.DiagnoseLayoutResolutionErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 170.

```reaction
when Referencing.resolve (code, detail, part: "layout", status: "invalid", subject)
where
  Paginating._allSeries () has (series)
  Paginating._pages (series) has (page)
  subject is pageSubjectForPage (page)
then
  Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: "site.yaml")
```

### fullSite.assets.DiagnoseLayoutResolutionErrors:pagination#2

Authored path: `fullSite.assets.DiagnoseLayoutResolutionErrors`.
- Covered by [Assets](../design/compositions/Assets.md), line 170.

```reaction
when Diagnosing.report (code, message: detail, scope: "references", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.assets.DiagnoseLayoutResolutionErrors:pagination
where
  Diagnosing._all () has (diagnostic, source: path)
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseMissingAbsoluteReferences

Authored path: `fullSite.assets.DiagnoseMissingAbsoluteReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 193.

```reaction
when Manifesting.seal ()
where
  view "unrecorded missing canonical reference" has (missingPath)
then
  Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath)
```

### fullSite.assets.DiagnoseRasterIngestFailures

Authored path: `fullSite.assets.DiagnoseRasterIngestFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 139.

```reaction
when Transcoding.ingest (subject: target, code, detail, status: "invalid")
where
  view "responsive body image awaiting an answer" has (producer, target)
  view "authored routed page" has (owner: producer, path)
then
  Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path)
```

### fullSite.assets.DiagnoseRasterIngestFailures#2

Authored path: `fullSite.assets.DiagnoseRasterIngestFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 139.

```reaction
when Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path), asked by fullSite.assets.DiagnoseRasterIngestFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.DiagnoseRasterRenditionFailures

Authored path: `fullSite.assets.DiagnoseRasterRenditionFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 141.

```reaction
when Transcoding.generateRenditions (original, code, detail, status: "failed")
where
  view "responsive body image awaiting an answer" has (original, producer)
  view "authored routed page" has (owner: producer, path)
then
  Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path)
```

### fullSite.assets.DiagnoseRasterRenditionFailures#2

Authored path: `fullSite.assets.DiagnoseRasterRenditionFailures`.
- Covered by [Assets](../design/compositions/Assets.md), line 141.

```reaction
when Diagnosing.report (code, message: detail, scope: "images", severity: "error", source: path), asked by fullSite.assets.DiagnoseRasterRenditionFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.assets.GenerateRasterRenditions

Authored path: `fullSite.assets.GenerateRasterRenditions`.
- Covered by [Assets](../design/compositions/Assets.md), line 96.

```reaction
when Transcoding.ingest (original, status: "ingested")
then
  Transcoding.generateRenditions (original)
```

### fullSite.assets.HoldNonlocalBodyReferences

Authored path: `fullSite.assets.HoldNonlocalBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 14.

```reaction
when Referencing.scan (part: "body", source)
where
  Referencing._references (source) has (raw, reference)
  kind is targetKind (target: raw)
  kind is among ["absolute", "external", "fragment"]
then
  Referencing.resolve (form: "address", reference, value: raw)
```

### fullSite.assets.HoldNonlocalLayoutReferences

Authored path: `fullSite.assets.HoldNonlocalLayoutReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 159.

```reaction
when Referencing.scan (part: "layout", source)
where
  Referencing._references (source) has (raw, reference)
  kind is targetKind (target: raw)
  kind is among ["external", "fragment"]
then
  Referencing.resolve (form: "address", reference, value: raw)
```

### fullSite.assets.IngestRasterBodyImages

Authored path: `fullSite.assets.IngestRasterBodyImages`.
- Covered by [Assets](../design/compositions/Assets.md), line 93.

```reaction
when Referencing.scan (part: "body", source)
where
  view "raster image references in (source)" with (source) has (path, raw, target)
  Filing._file (file: target) has (content)
  projected is outputPathAddress (path)
  address is retargetReference (original: raw, replacement: projected)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
then
  Transcoding.ingest (content, subject: target)
```

### fullSite.assets.ProvideRasterOffers

Authored path: `fullSite.assets.ProvideRasterOffers`.
- Covered by [Assets](../design/compositions/Assets.md), line 121.

```reaction
when Manifesting.intend (claim, path, producer, status: "staged")
where
  view "responsive body image awaiting an answer" has (original, producer, reference)
  Transcoding._renditions (original) has (fallback: false, format, order, rendition, width)
  claim is artifactClaimForRendition (rendition)
  Embedding._for (subject: reference) has (complete: false, embedding)
  address is outputPathAddress (path)
then
  Embedding.provideCandidate (address, embedding, format, order, width)
```

### fullSite.assets.RebaseAbsoluteLayoutReferences

Authored path: `fullSite.assets.RebaseAbsoluteLayoutReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 161.

```reaction
when Referencing.scan (part: "layout", source)
where
  Referencing._references (source) has (raw, reference)
  kind is targetKind (target: raw)
  kind is among ["absolute"]
  view "deployed address for (target)" with (target: raw) has (url)
  valid is isNonemptyBoundaryText (value: url)
  valid is among [true]
then
  Referencing.resolve (form: "address", reference, value: url)
```

### fullSite.assets.RetargetRoutedBodyLinks

Authored path: `fullSite.assets.RetargetRoutedBodyLinks`.
- Covered by [Assets](../design/compositions/Assets.md), line 36.

```reaction
when Referencing.scan (part: "body", source)
where
  view "resolved local body references in (source)" with (source) has (assetOwner, raw, reference)
  Routing._address (owner: assetOwner) has (address)
  retargeted is retargetReference (original: raw, replacement: address)
  valid is isNonemptyBoundaryText (value: retargeted)
  valid is among [true]
then
  Referencing.resolve (form: "address", reference, value: retargeted)
```

### fullSite.assets.StageCopyableBodyAssets

Authored path: `fullSite.assets.StageCopyableBodyAssets`.
- Covered by [Assets](../design/compositions/Assets.md), line 58.

```reaction
when Referencing.scan (part: "body", source)
where
  view "copyable references in (source)" with (source) has (assetOwner, path, producer, raw, target)
  Manifesting._openFor (producer) has (attempt)
  projected is outputPathAddress (path)
  address is retargetReference (original: raw, replacement: projected)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  Filing._file (file: target) has (content)
  claim is artifactClaimForOwner (owner: assetOwner)
then
  Manifesting.intend (attempt, claim, content, medium: "application/octet-stream", path, producer)
```

### fullSite.assets.StageRasterFallbacks

Authored path: `fullSite.assets.StageRasterFallbacks`.
- Covered by [Assets](../design/compositions/Assets.md), line 99.

```reaction
when Transcoding.generateRenditions (original, status: "generated")
where
  view "responsive body image awaiting an answer" has (assetOwner, original, path, producer)
  Manifesting._openFor (producer) has (attempt)
  Transcoding._renditions (original) has (content, fallback: true, mediaType: medium)
  claim is artifactClaimForOwner (owner: assetOwner)
then
  Manifesting.intend (attempt, claim, content, medium, path, producer)
```

### fullSite.assets.StageRasterRenditions

Authored path: `fullSite.assets.StageRasterRenditions`.
- Covered by [Assets](../design/compositions/Assets.md), line 113.

```reaction
when Embedding.declare (subject: reference, completed: false, status: "declared")
where
  view "responsive body image awaiting an answer" has (original, producer, reference)
  Manifesting._openFor (producer) has (attempt)
  Transcoding._renditions (original) has (content, fallback: false, mediaType: medium, name, rendition)
  view "accepted paths" has (paths)
  prefix is configuredPath (key: "assets", paths)
  path is joinPath (name, prefix)
  claim is artifactClaimForRendition (rendition)
then
  Manifesting.intend (attempt, claim, content, medium, path, producer)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:absent

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Referencing.scan (part: "body", source)
where
  view "relative body references in (source)" with (source) has (pagePath, raw, status: "missing")
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:absent:absent#2

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath, diagnostic), asked by fullSite.assets.WarnAndProjectMissingBodyReferences:absent
where
  Diagnosing._for (source: missingPath) has (diagnostic)
  earlier, Referencing.scan (part: "body", source)
  view "relative body references in (source)" with (source) has (pagePath, raw, reference, status: "missing")
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Referencing.resolve (form: "address", reference, value: address)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:absent:unpublished#2

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath, diagnostic), asked by fullSite.assets.WarnAndProjectMissingBodyReferences:absent
where
  Diagnosing._for (source: missingPath) has (diagnostic)
  earlier, Referencing.scan (part: "body", source)
  view "relative body references in (source)" with (source) has (pagePath, raw, reference, status: "found")
  view "resolved local body references in (source)" with (source) has (assetOwner, reference, target)
  no Routing._address (owner: assetOwner)
  DocumentParsing._document (subject: target)
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Referencing.resolve (form: "address", reference, value: address)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:unpublished

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Referencing.scan (part: "body", source)
where
  view "relative body references in (source)" with (source) has (pagePath, raw, reference, status: "found")
  view "resolved local body references in (source)" with (source) has (assetOwner, reference, target)
  no Routing._address (owner: assetOwner)
  DocumentParsing._document (subject: target)
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:unpublished:absent#2

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath, diagnostic), asked by fullSite.assets.WarnAndProjectMissingBodyReferences:unpublished
where
  Diagnosing._for (source: missingPath) has (diagnostic)
  earlier, Referencing.scan (part: "body", source)
  view "relative body references in (source)" with (source) has (pagePath, raw, reference, status: "missing")
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Referencing.resolve (form: "address", reference, value: address)
```

### fullSite.assets.WarnAndProjectMissingBodyReferences:unpublished:unpublished#2

Authored path: `fullSite.assets.WarnAndProjectMissingBodyReferences`.
- Covered by [Assets](../design/compositions/Assets.md), line 25.

```reaction
when Diagnosing.report (code: "MISSING_OUTPUT_REFERENCE", message: "No generated route or output file matches this reference.", scope: "references", severity: "warning", source: missingPath, diagnostic), asked by fullSite.assets.WarnAndProjectMissingBodyReferences:unpublished
where
  Diagnosing._for (source: missingPath) has (diagnostic)
  earlier, Referencing.scan (part: "body", source)
  view "relative body references in (source)" with (source) has (pagePath, raw, reference, status: "found")
  view "resolved local body references in (source)" with (source) has (assetOwner, reference, target)
  no Routing._address (owner: assetOwner)
  DocumentParsing._document (subject: target)
  address is prospectiveLocalReferenceAddress (sourcePath: pagePath, target: raw)
  valid is isNonemptyBoundaryText (value: address)
  valid is among [true]
  missingPath is absoluteReferencePath (target: address)
then
  Referencing.resolve (form: "address", reference, value: address)
```

### fullSite.build.AdvanceFromConfiguration

Authored path: `fullSite.build.AdvanceFromConfiguration`.
- Covered by [Build](../design/compositions/Build.md), line 166.

```reaction
when Configuring.load ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
  view "configuration is complete"
  view "accepted paths" has (paths)
  path is configuredPath (key: "content", paths)
then
  Locating.inspectLocation (name: "content", path)
```

### fullSite.build.AdvanceFromRender:complete

Authored path: `fullSite.build.AdvanceFromRender`.
- Covered by [Build](../design/compositions/Build.md), line 232.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  no Manifesting._open ()
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "sitemap")
  enabled is among [false]
  view "render gate is ready"
then
  Manifesting.seal ()
```

### fullSite.build.AdvanceFromRender:errors

Authored path: `fullSite.build.AdvanceFromRender`.
- Covered by [Build](../design/compositions/Build.md), line 232.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  no Manifesting._open ()
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "sitemap")
  enabled is among [false]
  no view "render gate is ready"
  Diagnosing._clean () has (clean: false)
then
  Manifesting.seal ()
```

### fullSite.build.AdvanceFromSources:build-errors

Authored path: `fullSite.build.AdvanceFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 217.
- Covered by [Sources](../design/compositions/Sources.md), line 64.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  view "source roots are ready with publication (publishing)" with (publishing: true)
  Installing._destination ()
  no view "sources and indexes are complete with publication (publishing)" with (publishing: true)
  Diagnosing._clean () has (clean: false)
then
  Manifesting.open ()
```

### fullSite.build.AdvanceFromSources:indexed-build

Authored path: `fullSite.build.AdvanceFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 217.
- Covered by [Sources](../design/compositions/Sources.md), line 64.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  view "source roots are ready with publication (publishing)" with (publishing: true)
  Installing._destination ()
  view "sources and indexes are complete with publication (publishing)" with (publishing: true)
then
  Manifesting.open ()
```

### fullSite.build.AdvanceFromSources:indexed-inspection

Authored path: `fullSite.build.AdvanceFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 217.
- Covered by [Sources](../design/compositions/Sources.md), line 64.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["inspect"]
  view "source roots are ready with publication (publishing)" with (publishing: false)
  view "sources and indexes are complete with publication (publishing)" with (publishing: false)
then
  Manifesting.open ()
```

### fullSite.build.AdvanceFromSources:inspection-errors

Authored path: `fullSite.build.AdvanceFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 217.
- Covered by [Sources](../design/compositions/Sources.md), line 64.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["inspect"]
  view "source roots are ready with publication (publishing)" with (publishing: false)
  no view "sources and indexes are complete with publication (publishing)" with (publishing: false)
  Diagnosing._clean () has (clean: false)
then
  Manifesting.open ()
```

### fullSite.build.BuildFaultsInterruptDelivery

Authored path: `fullSite.build.BuildFaultsInterruptDelivery`.
- Covered by [Build](../design/compositions/Build.md), line 320.

```reaction
when any action is faulted
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
then
  DeliveryArbitration.interrupt (delivery)
```

### fullSite.build.BuildRefusalsInterruptDelivery

Authored path: `fullSite.build.BuildRefusalsInterruptDelivery`.
- Covered by [Build](../design/compositions/Build.md), line 318.

```reaction
when any action is refused
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
then
  DeliveryArbitration.interrupt (delivery)
```

### fullSite.build.BuildSiteAtConfiguredOutput

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when RequestBoundary.request (destination, directory, path: "/site/build", requestId)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [true]
  absent is isAbsentDestination (value: destination)
  absent is among [true]
then
  DeliveryArbitration.begin (purpose: "publish-configured")
```

### fullSite.build.BuildSiteAtConfiguredOutput#2

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when DeliveryArbitration.begin (purpose: "publish-configured"), asked by fullSite.build.BuildSiteAtConfiguredOutput
where
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  Locating.establishBase (path: directory)
```

### fullSite.build.BuildSiteAtConfiguredOutput:errors#3

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.BuildSiteAtConfiguredOutput#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (status: "none")
  Diagnosing._clean () has (clean: false)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (error: "BUILD_HAS_ERRORS", requestId)
```

### fullSite.build.BuildSiteAtConfiguredOutput:incomplete#3

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.BuildSiteAtConfiguredOutput#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (status: "none")
  Diagnosing._clean () has (clean: true)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (error: "BUILD_INCOMPLETE", requestId)
```

### fullSite.build.BuildSiteAtConfiguredOutput:installation-failed#3

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.BuildSiteAtConfiguredOutput#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (code, detail, status: "failed")
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (code, detail, error: "INSTALLATION_FAILED", requestId)
```

### fullSite.build.BuildSiteAtConfiguredOutput:installed#3

Authored path: `fullSite.build.BuildSiteAtConfiguredOutput`.
- Covered by [Build](../design/compositions/Build.md), line 51.
- Covered by [Build](../design/compositions/Build.md), line 79.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.BuildSiteAtConfiguredOutput#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (kept, removed, replaced, status: "installed", written)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (kept, removed, replaced, requestId, summary: former "site build summary", written)
```

### fullSite.build.BuildSiteAtDestination

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when RequestBoundary.request (destination, directory, path: "/site/build", requestId)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [true]
  absent is isAbsentDestination (value: destination)
  absent is among [false]
  argumentValid is isNonemptyBoundaryText (value: destination)
  argumentValid is among [true]
then
  DeliveryArbitration.begin (purpose: "publish-explicit")
```

### fullSite.build.BuildSiteAtDestination#2

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when DeliveryArbitration.begin (purpose: "publish-explicit"), asked by fullSite.build.BuildSiteAtDestination
where
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  Locating.establishBase (path: directory)
```

### fullSite.build.BuildSiteAtDestination#3

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.BuildSiteAtDestination#2
where
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  Locating.inspectLocation (name: "publication", path: destination)
```

### fullSite.build.BuildSiteAtDestination:errors#4

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when Locating.inspectLocation (name: "publication", path: destination), asked by fullSite.build.BuildSiteAtDestination#3
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (status: "none")
  Diagnosing._clean () has (clean: false)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (error: "BUILD_HAS_ERRORS", requestId)
```

### fullSite.build.BuildSiteAtDestination:incomplete#4

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when Locating.inspectLocation (name: "publication", path: destination), asked by fullSite.build.BuildSiteAtDestination#3
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (status: "none")
  Diagnosing._clean () has (clean: true)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (error: "BUILD_INCOMPLETE", requestId)
```

### fullSite.build.BuildSiteAtDestination:installation-failed#4

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when Locating.inspectLocation (name: "publication", path: destination), asked by fullSite.build.BuildSiteAtDestination#3
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (code, detail, status: "failed")
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (code, detail, error: "INSTALLATION_FAILED", requestId)
```

### fullSite.build.BuildSiteAtDestination:installed#4

Authored path: `fullSite.build.BuildSiteAtDestination`.
- Covered by [Build](../design/compositions/Build.md), line 53.
- Covered by [Build](../design/compositions/Build.md), line 80.

```reaction
when Locating.inspectLocation (name: "publication", path: destination), asked by fullSite.build.BuildSiteAtDestination#3
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  Installing._installation () has (kept, removed, replaced, status: "installed", written)
  earlier, RequestBoundary.request (destination, directory, path: "/site/build", requestId)
then
  RequestBoundary.respond (kept, removed, replaced, requestId, summary: former "site build summary", written)
```

### fullSite.build.ConfigureBuildDestination:configured

Authored path: `fullSite.build.ConfigureBuildDestination`.
- Covered by [Build](../design/compositions/Build.md), line 210.

```reaction
when Filing.replaceTreeFromDirectory (name: "public", status: "loaded")
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  no view "overlapping staging pair"
  purpose is among ["publish-configured"]
  view "publication place" has (contained: true, destination, resolved: true)
  prefix is publicationTransactionPrefix (destination)
then
  Installing.configureDestination (destination, prefix)
```

### fullSite.build.ConfigureBuildDestination:explicit

Authored path: `fullSite.build.ConfigureBuildDestination`.
- Covered by [Build](../design/compositions/Build.md), line 210.

```reaction
when Filing.replaceTreeFromDirectory (name: "public", status: "loaded")
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  no view "overlapping staging pair"
  purpose is among ["publish-explicit"]
  view "publication place" has (destination)
  prefix is publicationTransactionPrefix (destination)
then
  Installing.configureDestination (destination, prefix)
```

### fullSite.build.DecodeSettingsFile

Authored path: `fullSite.build.DecodeSettingsFile`.
- Covered by [Build](../design/compositions/Build.md), line 159.

```reaction
when Filing.replaceTreeFromFile (name: "settings")
where
  DeliveryArbitration._active () has (interrupted: false)
  view "UTF-8 site settings document" has (file, text: source)
  schema is syncpressConfigSchema
then
  Configuring.load (schema, source, subject: file)
```

### fullSite.build.DiagnoseDestinationProblems

Authored path: `fullSite.build.DiagnoseDestinationProblems`.
- Covered by [Build](../design/compositions/Build.md), line 429.

```reaction
when Installing.configureDestination (destination: requested, code, detail, status: "problem")
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: requested)
```

### fullSite.build.DiagnoseEstablishBaseProblems

Authored path: `fullSite.build.DiagnoseEstablishBaseProblems`.
- Covered by [Build](../design/compositions/Build.md), line 419.

```reaction
when Locating.establishBase (path: requested, code, detail, status: "problem")
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: requested)
```

### fullSite.build.DiagnoseInspectLocationProblems

Authored path: `fullSite.build.DiagnoseInspectLocationProblems`.
- Covered by [Build](../design/compositions/Build.md), line 421.

```reaction
when Locating.inspectLocation (path: requested, code, detail, status: "problem")
where
  code is among ["LOCATION_UNRESOLVABLE"]
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: requested)
```

### fullSite.build.DiagnoseSettingsLoadProblems

Authored path: `fullSite.build.DiagnoseSettingsLoadProblems`.
- Covered by [Build](../design/compositions/Build.md), line 425.

```reaction
when Filing.replaceTreeFromFile (code, detail, status: "problem")
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: "site.yaml")
```

### fullSite.build.DiagnoseSourceRootProblems

Authored path: `fullSite.build.DiagnoseSourceRootProblems`.
- Covered by [Build](../design/compositions/Build.md), line 427.

```reaction
when Filing.replaceTreeFromDirectory (name: requested, code, detail, status: "problem")
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: requested)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:lexical

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  name is among ["settings", "content", "templates", "public", "output"]
  contained is among [false]
then
  Diagnosing.report (code: "OUTSIDE_PROJECT", message: "A configured place escapes the project.", scope: "project-staging", severity: "error", source: path)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:overlap-first

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  view "overlapping staging pair" has (otherPath, place)
then
  Diagnosing.report (code: "OVERLAPPING_LOCATIONS", message: "Project staging places overlap.", scope: "project-staging", severity: "error", source: otherPath)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:overlap-second

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  view "overlapping staging pair" has (other: place, path: otherPath)
then
  Diagnosing.report (code: "OVERLAPPING_LOCATIONS", message: "Project staging places overlap.", scope: "project-staging", severity: "error", source: otherPath)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:publication-lexical

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  name is among ["publication"]
  DeliveryArbitration._active () has (interrupted: false, purpose: "publish-configured")
  contained is among [false]
then
  Diagnosing.report (code: "OUTSIDE_PROJECT", message: "The configured output escapes the project.", scope: "project-staging", severity: "error", source: path)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:publication-resolved

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  name is among ["publication"]
  DeliveryArbitration._active () has (interrupted: false, purpose: "publish-configured")
  contained is among [true]
  resolved is among [false]
then
  Diagnosing.report (code: "OUTSIDE_PROJECT", message: "The configured output resolves outside the project.", scope: "project-staging", severity: "error", source: path)
```

### fullSite.build.DiagnoseStagingBoundaryViolations:resolved

Authored path: `fullSite.build.DiagnoseStagingBoundaryViolations`.
- Covered by [Build](../design/compositions/Build.md), line 431.

```reaction
when Locating.inspectLocation (name, contained, path, place, resolved, status: "admitted")
where
  name is among ["settings", "content", "templates", "public"]
  contained is among [true]
  resolved is among [false]
then
  Diagnosing.report (code: "OUTSIDE_PROJECT", message: "A configured place resolves outside the project.", scope: "project-staging", severity: "error", source: path)
```

### fullSite.build.InspectConfiguredPublication

Authored path: `fullSite.build.InspectConfiguredPublication`.
- Covered by [Build](../design/compositions/Build.md), line 184.

```reaction
when Locating.inspectLocation (name: "templates")
where
  DeliveryArbitration._active () has (interrupted: false, purpose: "publish-configured")
  view "accepted paths" has (paths)
  path is configuredPath (key: "output", paths)
then
  Locating.inspectLocation (name: "publication", path)
```

### fullSite.build.InspectPublicRoot

Authored path: `fullSite.build.InspectPublicRoot`.
- Covered by [Build](../design/compositions/Build.md), line 188.

```reaction
when Locating.inspectLocation (name: "templates")
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["inspect", "publish-explicit"]
  view "accepted paths" has (paths)
  path is configuredPath (key: "public", paths)
then
  Locating.inspectLocation (name: "public", path)
```

### fullSite.build.InspectPublicRootAfterPublication

Authored path: `fullSite.build.InspectPublicRootAfterPublication`.
- Covered by [Build](../design/compositions/Build.md), line 190.

```reaction
when Locating.inspectLocation (name: "publication")
where
  DeliveryArbitration._active () has (interrupted: false, purpose: "publish-configured")
  earlier, Locating.inspectLocation (name: "templates")
  view "accepted paths" has (paths)
  path is configuredPath (key: "public", paths)
then
  Locating.inspectLocation (name: "public", path)
```

### fullSite.build.InspectSettingsLocation

Authored path: `fullSite.build.InspectSettingsLocation`.
- Covered by [Build](../design/compositions/Build.md), line 148.

```reaction
when Locating.establishBase (status: "grounded")
where
  DeliveryArbitration._active () has (interrupted: false)
then
  Locating.inspectLocation (name: "settings", path: "site.yaml")
```

### fullSite.build.InspectSite

Authored path: `fullSite.build.InspectSite`.
- Covered by [Build](../design/compositions/Build.md), line 60.
- Covered by [Build](../design/compositions/Build.md), line 83.

```reaction
when RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [true]
  argumentValid is isNonemptyBoundaryText (value: target)
  argumentValid is among [true]
then
  DeliveryArbitration.begin (purpose: "inspect")
```

### fullSite.build.InspectSite#2

Authored path: `fullSite.build.InspectSite`.
- Covered by [Build](../design/compositions/Build.md), line 60.
- Covered by [Build](../design/compositions/Build.md), line 83.

```reaction
when DeliveryArbitration.begin (purpose: "inspect"), asked by fullSite.build.InspectSite
where
  earlier, RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
then
  Locating.establishBase (path: directory)
```

### fullSite.build.InspectSite:found#3

Authored path: `fullSite.build.InspectSite`.
- Covered by [Build](../design/compositions/Build.md), line 60.
- Covered by [Build](../design/compositions/Build.md), line 83.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.InspectSite#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  earlier, RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
  view "inspection owner for (target)" with (target) has (owner)
  view "display label for (owner)" with (owner) has (label)
then
  RequestBoundary.respond (inspection: former "site inspection for (owner)" with (owner), owner: label, requestId)
```

### fullSite.build.InspectSite:missing#3

Authored path: `fullSite.build.InspectSite`.
- Covered by [Build](../design/compositions/Build.md), line 60.
- Covered by [Build](../design/compositions/Build.md), line 83.

```reaction
when Locating.establishBase (path: directory), asked by fullSite.build.InspectSite#2
at the flow's settlement frontier
where
  no DeliveryArbitration._active ()
  earlier, RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
  no view "inspection owner for (target)" with (target)
then
  RequestBoundary.respond (error: "INSPECTION_TARGET_NOT_FOUND", requestId)
```

### fullSite.build.InspectTemplatesRoot

Authored path: `fullSite.build.InspectTemplatesRoot`.
- Covered by [Build](../design/compositions/Build.md), line 182.

```reaction
when Locating.inspectLocation (name: "content")
where
  DeliveryArbitration._active () has (interrupted: false)
  view "accepted paths" has (paths)
  path is configuredPath (key: "templates", paths)
then
  Locating.inspectLocation (name: "templates", path)
```

### fullSite.build.InstallPublishedSite

Authored path: `fullSite.build.InstallPublishedSite`.
- Covered by [Build](../design/compositions/Build.md), line 263.

```reaction
when Manifesting.seal ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  view "publication gate is ready"
  Installing._installation () has (status: "none")
then
  Installing.install (entries: former "sealed installation tree")
```

### fullSite.build.LoadContentRoot

Authored path: `fullSite.build.LoadContentRoot`.
- Covered by [Build](../design/compositions/Build.md), line 196.

```reaction
when Locating.inspectLocation (name: "public")
where
  DeliveryArbitration._active () has (interrupted: false)
  no view "overlapping staging pair"
  Locating._named (name: "content") has (place)
  Locating._place (place) has (contained: true, real: directory, resolved: true)
then
  Filing.replaceTreeFromDirectory (directory, name: "content")
```

### fullSite.build.LoadPublicRoot

Authored path: `fullSite.build.LoadPublicRoot`.
- Covered by [Build](../design/compositions/Build.md), line 207.

```reaction
when Filing.replaceTreeFromDirectory (name: "templates", status: "loaded")
where
  DeliveryArbitration._active () has (interrupted: false)
  no view "overlapping staging pair"
  Locating._named (name: "public") has (place)
  Locating._place (place) has (contained: true, real: directory, resolved: true)
then
  Filing.replaceTreeFromDirectory (directory, name: "public")
```

### fullSite.build.LoadSettingsFile

Authored path: `fullSite.build.LoadSettingsFile`.
- Covered by [Build](../design/compositions/Build.md), line 153.

```reaction
when Locating.inspectLocation (name: "settings")
where
  DeliveryArbitration._active () has (interrupted: false)
  Locating._named (name: "settings") has (place)
  Locating._place (place) has (contained: true, real, resolved: true)
then
  Filing.replaceTreeFromFile (name: "settings", path: "site.yaml", source: real)
```

### fullSite.build.LoadTemplatesRoot

Authored path: `fullSite.build.LoadTemplatesRoot`.
- Covered by [Build](../design/compositions/Build.md), line 204.

```reaction
when Filing.replaceTreeFromDirectory (name: "content", status: "loaded")
where
  DeliveryArbitration._active () has (interrupted: false)
  no view "overlapping staging pair"
  Locating._named (name: "templates") has (place)
  Locating._place (place) has (contained: true, real: directory, resolved: true)
then
  Filing.replaceTreeFromDirectory (directory, name: "templates")
```

### fullSite.build.ReadSiteSummary

Authored path: `fullSite.build.ReadSiteSummary`.
- Covered by [Build](../design/compositions/Build.md), line 61.
- Covered by [Build](../design/compositions/Build.md), line 84.

```reaction
when RequestBoundary.request (path: "/site/summary", requestId)
then
  RequestBoundary.respond (requestId, summary: former "site build summary")
```

### fullSite.build.RejectInvalidBuildDestination

Authored path: `fullSite.build.RejectInvalidBuildDestination`.
- Covered by [Build](../design/compositions/Build.md), line 47.
- Covered by [Build](../design/compositions/Build.md), line 78.

```reaction
when RequestBoundary.request (destination, directory, path: "/site/build", requestId)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [true]
  absent is isAbsentDestination (value: destination)
  absent is among [false]
  argumentValid is isNonemptyBoundaryText (value: destination)
  argumentValid is among [false]
then
  RequestBoundary.respond (error: "INVALID_DESTINATION", requestId)
```

### fullSite.build.RejectInvalidBuildDirectory

Authored path: `fullSite.build.RejectInvalidBuildDirectory`.
- Covered by [Build](../design/compositions/Build.md), line 31.
- Covered by [Build](../design/compositions/Build.md), line 44.
- Covered by [Build](../design/compositions/Build.md), line 77.

```reaction
when RequestBoundary.request (destination, directory, path: "/site/build", requestId)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [false]
then
  RequestBoundary.respond (error: "INVALID_DIRECTORY", requestId)
```

### fullSite.build.RejectInvalidInspectDirectory

Authored path: `fullSite.build.RejectInvalidInspectDirectory`.
- Covered by [Build](../design/compositions/Build.md), line 33.
- Covered by [Build](../design/compositions/Build.md), line 56.
- Covered by [Build](../design/compositions/Build.md), line 81.

```reaction
when RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [false]
then
  RequestBoundary.respond (error: "INVALID_DIRECTORY", requestId)
```

### fullSite.build.RejectInvalidInspectTarget

Authored path: `fullSite.build.RejectInvalidInspectTarget`.
- Covered by [Build](../design/compositions/Build.md), line 58.
- Covered by [Build](../design/compositions/Build.md), line 82.

```reaction
when RequestBoundary.request (directory, path: "/site/inspect", requestId, target)
where
  directoryValid is isNonemptyBoundaryText (value: directory)
  directoryValid is among [true]
  argumentValid is isNonemptyBoundaryText (value: target)
  argumentValid is among [false]
then
  RequestBoundary.respond (error: "INVALID_TARGET", requestId)
```

### fullSite.build.ReportInstallFailure

Authored path: `fullSite.build.ReportInstallFailure`.
- Covered by [Build](../design/compositions/Build.md), line 278.

```reaction
when Installing.install (code, detail, status: "failed")
where
  Installing._destination () has (destination)
then
  Diagnosing.report (code, message: detail, scope: "project-staging", severity: "error", source: destination)
```

### fullSite.build.SealManifest

Authored path: `fullSite.build.SealManifest`.
- Covered by [Build](../design/compositions/Build.md), line 250.

```reaction
when Templating.evaluateSource (part: "sitemap")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
then
  Manifesting.seal ()
```

### fullSite.build.SettleAfterInstallation

Authored path: `fullSite.build.SettleAfterInstallation`.
- Covered by [Build](../design/compositions/Build.md), line 274.

```reaction
when Installing.install ()
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.SettleFinalWave:inspection

Authored path: `fullSite.build.SettleFinalWave`.
- Covered by [Build](../design/compositions/Build.md), line 257.

```reaction
when Manifesting.seal ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["inspect"]
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.SettleFinalWave:unpublishable

Authored path: `fullSite.build.SettleFinalWave`.
- Covered by [Build](../design/compositions/Build.md), line 257.

```reaction
when Manifesting.seal ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  no view "publication gate is ready"
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterBaseProblem

Authored path: `fullSite.build.StopAfterBaseProblem`.
- Covered by [Build](../design/compositions/Build.md), line 151.

```reaction
when Locating.establishBase (status: "problem")
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterSettingsInspection:absent

Authored path: `fullSite.build.StopAfterSettingsInspection`.
- Covered by [Build](../design/compositions/Build.md), line 157.

```reaction
when Locating.inspectLocation (name: "settings")
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  no Locating._named (name: "settings")
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterSettingsInspection:escaping

Authored path: `fullSite.build.StopAfterSettingsInspection`.
- Covered by [Build](../design/compositions/Build.md), line 157.

```reaction
when Locating.inspectLocation (name: "settings")
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  Locating._named (name: "settings") has (place)
  no Locating._place (place) has (contained: true, resolved: true)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterSettingsLoad:encoding

Authored path: `fullSite.build.StopAfterSettingsLoad`.
- Covered by [Build](../design/compositions/Build.md), line 164.

```reaction
when Filing.replaceTreeFromFile (name: "settings", status)
where
  DeliveryArbitration._active () has (interrupted: false)
  no view "UTF-8 site settings document"
  status is among ["loaded"]
then
  Diagnosing.report (code: "INVALID_TEXT", message: "site.yaml is not valid UTF-8.", scope: "project-staging", severity: "error", source: "site.yaml")
```

### fullSite.build.StopAfterSettingsLoad:encoding#2

Authored path: `fullSite.build.StopAfterSettingsLoad`.
- Covered by [Build](../design/compositions/Build.md), line 164.

```reaction
when Diagnosing.report (code: "INVALID_TEXT", message: "site.yaml is not valid UTF-8.", scope: "project-staging", severity: "error", source: "site.yaml"), asked by fullSite.build.StopAfterSettingsLoad:encoding
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  earlier, Filing.replaceTreeFromFile (name: "settings", status)
  status is among ["loaded"]
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterSettingsLoad:load-problem

Authored path: `fullSite.build.StopAfterSettingsLoad`.
- Covered by [Build](../design/compositions/Build.md), line 164.

```reaction
when Filing.replaceTreeFromFile (name: "settings", status)
where
  DeliveryArbitration._active () has (interrupted: false)
  no view "UTF-8 site settings document"
  status is among ["problem"]
  DeliveryArbitration._active () has (delivery, interrupted: false)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopAfterSettingsLoad:load-problem#2

Authored path: `fullSite.build.StopAfterSettingsLoad`.
- Covered by [Build](../design/compositions/Build.md), line 164.

```reaction
when DeliveryArbitration.settle (delivery), asked by fullSite.build.StopAfterSettingsLoad:load-problem
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  earlier, Filing.replaceTreeFromFile (name: "settings", status)
  status is among ["loaded"]
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromConfiguration

Authored path: `fullSite.build.StopFromConfiguration`.
- Covered by [Build](../design/compositions/Build.md), line 171.

```reaction
when Configuring.load ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  no view "configuration is complete"
  no Locating._named (name: "content")
  no Locating._named (name: "templates")
  no Locating._named (name: "public")
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromRender:incomplete

Authored path: `fullSite.build.StopFromRender`.
- Covered by [Build](../design/compositions/Build.md), line 237.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  no Manifesting._open ()
  no view "render gate is ready"
  Diagnosing._clean () has (clean: true)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromRender:open-attempt

Authored path: `fullSite.build.StopFromRender`.
- Covered by [Build](../design/compositions/Build.md), line 237.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  Manifesting._open ()
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromRender:unopened

Authored path: `fullSite.build.StopFromRender`.
- Covered by [Build](../design/compositions/Build.md), line 237.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false)
  Manifesting._phase () has (phase: "IDLE")
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromSources:incomplete-build

Authored path: `fullSite.build.StopFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 226.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  view "source roots are ready with publication (publishing)" with (publishing: true)
  Installing._destination ()
  no view "sources and indexes are complete with publication (publishing)" with (publishing: true)
  Diagnosing._clean () has (clean: true)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromSources:incomplete-inspection

Authored path: `fullSite.build.StopFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 226.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["inspect"]
  view "source roots are ready with publication (publishing)" with (publishing: false)
  no view "sources and indexes are complete with publication (publishing)" with (publishing: false)
  Diagnosing._clean () has (clean: true)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromSources:undirected

Authored path: `fullSite.build.StopFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 226.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  view "source roots are ready with publication (publishing)" with (publishing: true)
  no Installing._destination ()
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromSources:unready-build

Authored path: `fullSite.build.StopFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 226.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["publish-configured", "publish-explicit"]
  no view "source roots are ready with publication (publishing)" with (publishing: true)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.build.StopFromSources:unready-inspection

Authored path: `fullSite.build.StopFromSources`.
- Covered by [Build](../design/compositions/Build.md), line 226.

```reaction
when Locating.inspectLocation (name: "public")
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (delivery, interrupted: false, purpose)
  purpose is among ["inspect"]
  no view "source roots are ready with publication (publishing)" with (publishing: false)
then
  DeliveryArbitration.settle (delivery)
```

### fullSite.configuration.DeclareCollections:condition

Authored path: `fullSite.configuration.DeclareCollections`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 62.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["collections"], subject: file) has (key: name, value: entry)
  selector is collectionSelector (entry)
  direction is collectionDirection (entry)
  hasSort is hasCollectionSort (entry)
  hasCondition is hasCollectionCondition (entry)
  hasSort is among [false]
  hasCondition is among [true]
  condition is collectionCondition (entry)
then
  Cataloging.declare (condition, direction, name, selector, sort: null)
```

### fullSite.configuration.DeclareCollections:plain

Authored path: `fullSite.configuration.DeclareCollections`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 62.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["collections"], subject: file) has (key: name, value: entry)
  selector is collectionSelector (entry)
  direction is collectionDirection (entry)
  hasSort is hasCollectionSort (entry)
  hasCondition is hasCollectionCondition (entry)
  hasSort is among [false]
  hasCondition is among [false]
then
  Cataloging.declare (condition: null, direction, name, selector, sort: null)
```

### fullSite.configuration.DeclareCollections:sort

Authored path: `fullSite.configuration.DeclareCollections`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 62.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["collections"], subject: file) has (key: name, value: entry)
  selector is collectionSelector (entry)
  direction is collectionDirection (entry)
  hasSort is hasCollectionSort (entry)
  hasCondition is hasCollectionCondition (entry)
  hasSort is among [true]
  hasCondition is among [false]
  sort is collectionSort (entry)
then
  Cataloging.declare (condition: null, direction, name, selector, sort)
```

### fullSite.configuration.DeclareCollections:sort-condition

Authored path: `fullSite.configuration.DeclareCollections`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 62.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["collections"], subject: file) has (key: name, value: entry)
  selector is collectionSelector (entry)
  direction is collectionDirection (entry)
  hasSort is hasCollectionSort (entry)
  hasCondition is hasCollectionCondition (entry)
  hasSort is among [true]
  hasCondition is among [true]
  sort is collectionSort (entry)
  condition is collectionCondition (entry)
then
  Cataloging.declare (condition, direction, name, selector, sort)
```

### fullSite.configuration.DeclareImagePolicy

Authored path: `fullSite.configuration.DeclareImagePolicy`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 59.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._value (path: ["images"], subject: file) has (value: images)
  widths is imageWidths (images)
  formats is imageFormats (images)
then
  Transcoding.configurePolicy (formats, widths)
```

### fullSite.configuration.DeclareMarkdownProfiles

Authored path: `fullSite.configuration.DeclareMarkdownProfiles`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 54.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._value (path: ["markdown"], subject: file) has (value: markdown)
  extensions is markdownExtensions (markdown)
  raw is markdownRaw (markdown)
  headingIds is markdownHeadingIds (markdown)
then
  Converting.declareProfile (extensions, headingIds, kind: "markdown", name: "markdown", raw)
```

### fullSite.configuration.DeclareMarkdownProfiles#2

Authored path: `fullSite.configuration.DeclareMarkdownProfiles`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 54.

```reaction
when Converting.declareProfile (extensions, headingIds, kind: "markdown", name: "markdown", raw), asked by fullSite.configuration.DeclareMarkdownProfiles
then
  Converting.declareProfile (extensions: [], headingIds: false, kind: "verbatim", name: "verbatim", raw: true)
```

### fullSite.configuration.DeclarePaginationSeries

Authored path: `fullSite.configuration.DeclarePaginationSeries`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 74.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["deploy", "pagination"], subject: file) has (key: name, value: entry)
  perPage is paginationPerPage (entry)
  routePattern is paginationField (entry, key: "route")
then
  Paginating.declare (name, perPage, routePattern)
```

### fullSite.configuration.DeclareRedirects

Authored path: `fullSite.configuration.DeclareRedirects`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 71.

```reaction
when Configuring.load (subject: file, status: "accepted")
where
  Configuring._entries (path: ["deploy", "redirects"], subject: file) has (key: from, value)
  to is asTextValue (value)
then
  Redirecting.declare (from, to)
```

### fullSite.configuration.DiagnoseCollectionFailures

Authored path: `fullSite.configuration.DiagnoseCollectionFailures`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 103.

```reaction
when Cataloging.declare (name: entryKey, code, detail, status: "invalid")
where
  view "accepted configuration file" has (file)
  keys is domainPolicyFailurePath (code, entryKey, section: "collections")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.configuration.DiagnoseImagePolicyFailures

Authored path: `fullSite.configuration.DiagnoseImagePolicyFailures`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 100.

```reaction
when Transcoding.configurePolicy (code, detail, status: "invalid")
where
  view "accepted configuration file" has (file)
  keys is domainPolicyFailurePath (code, entryKey: "", section: "images")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.configuration.DiagnoseLoadedConfigurationProblems

Authored path: `fullSite.configuration.DiagnoseLoadedConfigurationProblems`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 20.

```reaction
when Configuring.load (subject: file, status: "invalid")
where
  Configuring._problems (subject: file) has (code, column, line, message)
then
  Diagnosing.report (code, column, line, message, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.configuration.DiagnoseMarkdownProfileFailures

Authored path: `fullSite.configuration.DiagnoseMarkdownProfileFailures`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 97.

```reaction
when Converting.declareProfile (code, detail, status: "invalid")
where
  view "accepted configuration file" has (file)
  keys is domainPolicyFailurePath (code, entryKey: "", section: "markdown")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.configuration.DiagnosePaginationFailures

Authored path: `fullSite.configuration.DiagnosePaginationFailures`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 109.

```reaction
when Paginating.declare (name: entryKey, code, detail, status: "invalid")
where
  view "accepted configuration file" has (file)
  keys is domainPolicyFailurePath (code, entryKey, section: "deploy.pagination")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.configuration.DiagnoseRedirectFailures

Authored path: `fullSite.configuration.DiagnoseRedirectFailures`.
- Covered by [Configuration](../design/compositions/Configuration.md), line 106.

```reaction
when Redirecting.declare (from: entryKey, code, detail, status: "invalid")
where
  view "accepted configuration file" has (file)
  keys is domainPolicyFailurePath (code, entryKey, section: "deploy.redirects")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "configuration", severity: "error", source: "site.yaml")
```

### fullSite.deployment.CheckRequiredNotFound

Authored path: `fullSite.deployment.CheckRequiredNotFound`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 18.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "requireNotFound")
  enabled is among [true]
  no view "authored routed page" has (address: "/404.html")
  view "accepted configuration file" has (file)
  Configuring._location (path: ["deploy", "requireNotFound"], subject: file) has (column, line)
then
  Diagnosing.report (code: "MISSING_NOT_FOUND", column, line, message: "A published content page must claim /404.html.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.ClaimPaginationRoutes

Authored path: `fullSite.deployment.ClaimPaginationRoutes`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 112.

```reaction
when Paginating.paginate (series)
where
  Paginating._pages (series) has (address, page)
  owner is routeOwnerForPage (page)
then
  Routing.claim (address, owner)
```

### fullSite.deployment.ClaimRedirectRoutes

Authored path: `fullSite.deployment.ClaimRedirectRoutes`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 81.

```reaction
when Manifesting.open ()
where
  Redirecting._all () has (from: address, redirect)
  owner is routeOwnerForRedirect (redirect)
then
  Routing.claim (address, owner)
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:feed

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Manifesting.intend (claim, path, producer, code, detail, status)
where
  status is among ["contested", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment artifact (claim) from (producer) of (kind)" with (claim, kind: "feed", producer) has (keys)
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:feed#2

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentArtifactIntents:feed
where
  earlier, Manifesting.intend (claim, path, producer, code, detail, status)
  status is among ["contested"]
  Manifesting._producers (path) has (producer: competing)
  view "display label for (owner)" with (owner: competing) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:nojekyll

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Manifesting.intend (claim, path, producer, code, detail, status)
where
  status is among ["contested", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment artifact (claim) from (producer) of (kind)" with (claim, kind: "nojekyll", producer) has (keys)
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:nojekyll#2

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentArtifactIntents:nojekyll
where
  earlier, Manifesting.intend (claim, path, producer, code, detail, status)
  status is among ["contested"]
  Manifesting._producers (path) has (producer: competing)
  view "display label for (owner)" with (owner: competing) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:pagination

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Manifesting.intend (claim, path, producer, code, detail, status)
where
  status is among ["contested", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment artifact (claim) from (producer) of (kind)" with (claim, kind: "pagination", producer) has (keys)
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:pagination#2

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentArtifactIntents:pagination
where
  earlier, Manifesting.intend (claim, path, producer, code, detail, status)
  status is among ["contested"]
  Manifesting._producers (path) has (producer: competing)
  view "display label for (owner)" with (owner: competing) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:redirect

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Manifesting.intend (claim, path, producer, code, detail, status)
where
  status is among ["contested", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment artifact (claim) from (producer) of (kind)" with (claim, kind: "redirect", producer) has (keys)
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:redirect#2

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentArtifactIntents:redirect
where
  earlier, Manifesting.intend (claim, path, producer, code, detail, status)
  status is among ["contested"]
  Manifesting._producers (path) has (producer: competing)
  view "display label for (owner)" with (owner: competing) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:sitemap

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Manifesting.intend (claim, path, producer, code, detail, status)
where
  status is among ["contested", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment artifact (claim) from (producer) of (kind)" with (claim, kind: "sitemap", producer) has (keys)
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentArtifactIntents:sitemap#2

Authored path: `fullSite.deployment.DiagnoseDeploymentArtifactIntents`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 195.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentArtifactIntents:sitemap
where
  earlier, Manifesting.intend (claim, path, producer, code, detail, status)
  status is among ["contested"]
  Manifesting._producers (path) has (producer: competing)
  view "display label for (owner)" with (owner: competing) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.deployment.DiagnoseDeploymentRouteClaims:pagination

Authored path: `fullSite.deployment.DiagnoseDeploymentRouteClaims`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 191.

```reaction
when Routing.claim (owner, code, detail, holder, status)
where
  status is among ["taken", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment owner (owner) of (kind)" with (kind: "pagination", owner) has (key)
  keys is deploymentFailureYamlPath (key, kind: "pagination")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentRouteClaims:pagination#2

Authored path: `fullSite.deployment.DiagnoseDeploymentRouteClaims`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 191.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentRouteClaims:pagination
where
  earlier, Routing.claim (owner, code, detail, holder, status)
  status is among ["taken"]
  view "display label for (owner)" with (owner: holder) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing route owner", source: label)
```

### fullSite.deployment.DiagnoseDeploymentRouteClaims:redirect

Authored path: `fullSite.deployment.DiagnoseDeploymentRouteClaims`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 191.

```reaction
when Routing.claim (owner, code, detail, holder, status)
where
  status is among ["taken", "invalid"]
  view "accepted configuration file" has (file)
  view "deployment owner (owner) of (kind)" with (kind: "redirect", owner) has (key)
  keys is deploymentFailureYamlPath (key, kind: "redirect")
  Configuring._location (path: keys, subject: file) has (column, line)
then
  Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseDeploymentRouteClaims:redirect#2

Authored path: `fullSite.deployment.DiagnoseDeploymentRouteClaims`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 191.

```reaction
when Diagnosing.report (code, column, line, message: detail, scope: "deployment", severity: "error", source: "site.yaml", diagnostic), asked by fullSite.deployment.DiagnoseDeploymentRouteClaims:redirect
where
  earlier, Routing.claim (owner, code, detail, holder, status)
  status is among ["taken"]
  view "display label for (owner)" with (owner: holder) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing route owner", source: label)
```

### fullSite.deployment.DiagnoseFeedRenderFailures

Authored path: `fullSite.deployment.DiagnoseFeedRenderFailures`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 75.

```reaction
when Templating.evaluateSource (part: "feed", code, column, line, message, status: "failed")
then
  Diagnosing.report (code, column, line, message, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseMissingPaginationTargets:collection

Authored path: `fullSite.deployment.DiagnoseMissingPaginationTargets`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 109.

```reaction
when Manifesting.open ()
where
  Paginating._allSeries () has (name)
  view "accepted configuration file" has (file)
  keys is deploymentFailureYamlPath (key: name, kind: "pagination")
  Configuring._location (path: keys, subject: file) has (column, line)
  view "pagination configuration for (name)" with (name) has (collection)
  no Cataloging._named (name: collection)
then
  Diagnosing.report (code: "PAGINATION_COLLECTION_NOT_FOUND", column, line, message: "The pagination collection is not defined.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnoseMissingPaginationTargets:template

Authored path: `fullSite.deployment.DiagnoseMissingPaginationTargets`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 109.

```reaction
when Manifesting.open ()
where
  Paginating._allSeries () has (name)
  view "accepted configuration file" has (file)
  keys is deploymentFailureYamlPath (key: name, kind: "pagination")
  Configuring._location (path: keys, subject: file) has (column, line)
  view "pagination configuration for (name)" with (name) has (templateName)
  no Templating._template (name: templateName)
then
  Diagnosing.report (code: "TEMPLATE_NOT_FOUND", column, line, message: "The pagination template is not defined.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.DiagnosePaginationBodyFailures

Authored path: `fullSite.deployment.DiagnosePaginationBodyFailures`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 199.

```reaction
when Templating.evaluateSource (part: "pagination-body", subject, code, column, line, message, source: reported, status: "failed")
where
  view "pagination page for (subject)" with (subject)
  source is fallbackDiagnosticSource (fallback: "site.yaml", reported)
then
  Diagnosing.report (code, column, line, message, scope: "deployment", severity: "error", source)
```

### fullSite.deployment.DiagnosePaginationLayoutFailures

Authored path: `fullSite.deployment.DiagnosePaginationLayoutFailures`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 203.

```reaction
when Templating.evaluateTemplate (part: "layout", subject, code, column, line, message, source: reported, status: "failed")
where
  view "pagination page for (subject)" with (subject)
  source is fallbackDiagnosticSource (fallback: "site.yaml", reported)
then
  Diagnosing.report (code, column, line, message, scope: "deployment", severity: "error", source)
```

### fullSite.deployment.DiagnoseSitemapRenderFailures

Authored path: `fullSite.deployment.DiagnoseSitemapRenderFailures`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 207.

```reaction
when Templating.evaluateSource (part: "sitemap", code, column, line, message, status: "failed")
then
  Diagnosing.report (code, column, line, message, scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.EmitClaimedRedirects:external

Authored path: `fullSite.deployment.EmitClaimedRedirects`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 85.

```reaction
when Routing.claim (address, owner, status: "claimed")
where
  view "route owner (owner) comes from a redirect" with (owner) has (targetKind: kind, to: term)
  path is addressOutputPath (address)
  claim is artifactClaimForOwner (owner)
  kind is among ["external"]
  content is redirectHtmlDocument (canonical: term, target: term)
then
  Manifesting.intend (claim, content, medium: "text/html", path, producer: owner)
```

### fullSite.deployment.EmitClaimedRedirects:local

Authored path: `fullSite.deployment.EmitClaimedRedirects`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 85.

```reaction
when Routing.claim (address, owner, status: "claimed")
where
  view "route owner (owner) comes from a redirect" with (owner) has (targetKind: kind, to: term)
  path is addressOutputPath (address)
  claim is artifactClaimForOwner (owner)
  kind is among ["local"]
  view "deployed address for (target)" with (target: term) has (url: target)
  no view "absolute address for (address)" with (address: term)
  content is redirectHtmlDocument (canonical: target, target)
then
  Manifesting.intend (claim, content, medium: "text/html", path, producer: owner)
```

### fullSite.deployment.EmitClaimedRedirects:origin

Authored path: `fullSite.deployment.EmitClaimedRedirects`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 85.

```reaction
when Routing.claim (address, owner, status: "claimed")
where
  view "route owner (owner) comes from a redirect" with (owner) has (targetKind: kind, to: term)
  path is addressOutputPath (address)
  claim is artifactClaimForOwner (owner)
  kind is among ["local"]
  view "deployed address for (target)" with (target: term) has (url: target)
  view "absolute address for (address)" with (address: term) has (url: canonical)
  content is redirectHtmlDocument (canonical, target)
then
  Manifesting.intend (claim, content, medium: "text/html", path, producer: owner)
```

### fullSite.deployment.EmitNojekyllMarker

Authored path: `fullSite.deployment.EmitNojekyllMarker`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 23.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "nojekyll")
  enabled is among [true]
  view "accepted configuration file" has (file)
  Configuring._node (path: ["deploy", "nojekyll"], subject: file) has (node)
  producer is routeOwnerForFile (file)
  claim is artifactClaimForNode (node)
then
  Manifesting.intend (claim, content: "", medium: "text/plain", path: ".nojekyll", producer)
```

### fullSite.deployment.PaginateDeclaredSeries

Authored path: `fullSite.deployment.PaginateDeclaredSeries`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 104.

```reaction
when Manifesting.open ()
where
  Paginating._allSeries () has (name, series)
  view "pagination configuration for (name)" with (name) has (collection, templateName)
  Cataloging._named (name: collection) has (catalog)
  Templating._template (name: templateName)
then
  Paginating.paginate (items: former "ordered item identities of catalog (catalog)" with (catalog), series)
```

### fullSite.deployment.RenderClaimedPaginationPages

Authored path: `fullSite.deployment.RenderClaimedPaginationPages`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 122.

```reaction
when Templating.evaluateSource (part: "pagination-body", subject, output: content, status: "rendered")
where
  view "pagination page for (subject)" with (subject) has (name, page)
  view "pagination configuration for (name)" with (name) has (templateName)
  Paginating._series (name) has (series)
  Paginating._pages (series) has (items, page)
  Templating._template (name: templateName) has (template)
  trusted is trustedLayoutPaths
then
  Templating.evaluateTemplate (context: former "layout context for pagination page (page)" with (content, items, page), part: "layout", subject, template, trusted)
```

### fullSite.deployment.RenderConfiguredFeed

Authored path: `fullSite.deployment.RenderConfiguredFeed`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 48.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is hasConfiguredFeed (deploy)
  enabled is among [true]
  collection is feedField (deploy, key: "collection")
  Cataloging._named (name: collection) has (catalog)
  no view "invalid Atom entry in (catalog)" with (catalog)
  path is feedField (deploy, key: "path")
  address is outputPathAddress (path)
  view "absolute address for (address)" with (address) has (url: link)
  view "accepted configuration file" has (file)
  whether Configuring._value (path: ["site", "title"], subject: file) has (value: siteTitle)
  whether Configuring._value (path: ["site", "description"], subject: file) has (value: siteDescription)
  whether Configuring._value (path: ["deploy", "feed", "title"], subject: file) has (value: feedTitle)
  whether Configuring._value (path: ["deploy", "feed", "description"], subject: file) has (value: feedDescription)
  titleFallback is textOr (otherwise: "Syncpress", value: siteTitle)
  subtitleFallback is textOr (otherwise: "", value: siteDescription)
  title is textOr (otherwise: titleFallback, value: feedTitle)
  subtitle is textOr (otherwise: subtitleFallback, value: feedDescription)
  subject is pageSubjectForFile (file)
  source is atomFeedSource
then
  Templating.evaluateSource (context: former "Atom context for (catalog) and (link)" with (catalog, link, subtitle, title), part: "feed", source, subject, trusted: [])
```

### fullSite.deployment.RenderPaginationBodies

Authored path: `fullSite.deployment.RenderPaginationBodies`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 115.

```reaction
when Routing.claim (owner, status: "claimed")
where
  view "deployment owner (owner) of (kind)" with (kind: "pagination", owner) has (key: name)
  view "pagination configuration for (name)" with (name) has (collection)
  Cataloging._named (name: collection) has (catalog)
  Paginating._series (name) has (series)
  Paginating._pages (series) has (items, page)
  owner is routeOwnerForPage (page)
  subject is pageSubjectForPage (page)
  source is paginationBodySource
then
  Templating.evaluateSource (context: former "body context for catalog (catalog) slice (items)" with (catalog, items), part: "pagination-body", source, subject, trusted: [])
```

### fullSite.deployment.RenderSitemap:complete

Authored path: `fullSite.deployment.RenderSitemap`.
- Covered by [Build](../design/compositions/Build.md), line 245.
- Covered by [Deployment](../design/compositions/Deployment.md), line 155.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  no Manifesting._open ()
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "sitemap")
  enabled is among [true]
  view "accepted configuration file" has (file)
  subject is pageSubjectForFile (file)
  source is sitemapXmlSource
  view "render gate is ready"
then
  Templating.evaluateSource (context: former "sitemap context in route order", part: "sitemap", source, subject, trusted: [])
```

### fullSite.deployment.RenderSitemap:errors

Authored path: `fullSite.deployment.RenderSitemap`.
- Covered by [Build](../design/compositions/Build.md), line 245.
- Covered by [Deployment](../design/compositions/Deployment.md), line 155.

```reaction
when Manifesting.open ()
at the flow's settlement frontier
where
  DeliveryArbitration._active () has (interrupted: false)
  Manifesting._phase () has (phase: "OPEN")
  no Manifesting._open ()
  view "accepted deployment settings" has (deploy)
  enabled is deployFlag (deploy, key: "sitemap")
  enabled is among [true]
  view "accepted configuration file" has (file)
  subject is pageSubjectForFile (file)
  source is sitemapXmlSource
  no view "render gate is ready"
  Diagnosing._clean () has (clean: false)
then
  Templating.evaluateSource (context: former "sitemap context in route order", part: "sitemap", source, subject, trusted: [])
```

### fullSite.deployment.ReportFeedOriginRequired

Authored path: `fullSite.deployment.ReportFeedOriginRequired`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 40.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is hasConfiguredFeed (deploy)
  enabled is among [true]
  view "accepted site settings" has (site)
  origin is hasSiteOrigin (site)
  origin is among [false]
  view "accepted configuration file" has (file)
  Configuring._location (path: ["deploy", "feed"], subject: file) has (column, line)
then
  Diagnosing.report (code: "ORIGIN_REQUIRED", column, line, message: "An Atom feed requires site.origin.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.ReportInvalidFeedEntries

Authored path: `fullSite.deployment.ReportInvalidFeedEntries`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 43.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is hasConfiguredFeed (deploy)
  enabled is among [true]
  collection is feedField (deploy, key: "collection")
  Cataloging._named (name: collection) has (catalog)
  view "invalid Atom entry in (catalog)" with (catalog)
  view "accepted configuration file" has (file)
  Configuring._location (path: ["deploy", "feed"], subject: file) has (column, line)
then
  Diagnosing.report (code: "INVALID_FEED_ENTRY", column, line, message: "A feed entry needs a claimed URL and a valid date.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.ReportMissingFeedCollection

Authored path: `fullSite.deployment.ReportMissingFeedCollection`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 36.

```reaction
when Manifesting.open ()
where
  view "accepted deployment settings" has (deploy)
  enabled is hasConfiguredFeed (deploy)
  enabled is among [true]
  collection is feedField (deploy, key: "collection")
  no Cataloging._named (name: collection)
  view "accepted configuration file" has (file)
  Configuring._location (path: ["deploy", "feed", "collection"], subject: file) has (column, line)
then
  Diagnosing.report (code: "FEED_COLLECTION_NOT_FOUND", column, line, message: "The feed collection is not defined.", scope: "deployment", severity: "error", source: "site.yaml")
```

### fullSite.deployment.ResolvedPaginationLayoutsStageOutput

Authored path: `fullSite.deployment.ResolvedPaginationLayoutsStageOutput`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 141.

```reaction
when Referencing.resolve (completed: true, part: "layout", status: "resolved", subject)
where
  view "pagination page for (subject)" with (subject) has (address, page)
  producer is routeOwnerForPage (page)
  Routing._address (owner: producer) has (address)
  claim is artifactClaimForOwner (owner: producer)
  path is addressOutputPath (address)
  Referencing._finished (part: "layout", subject) has (text)
then
  Manifesting.intend (claim, content: text, medium: "text/html", path, producer)
```

### fullSite.deployment.SettledPaginationLayoutsStageOutput

Authored path: `fullSite.deployment.SettledPaginationLayoutsStageOutput`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 139.

```reaction
when Referencing.scan (part: "layout", subject, completed: true)
where
  view "pagination page for (subject)" with (subject) has (address, page)
  producer is routeOwnerForPage (page)
  Routing._address (owner: producer) has (address)
  claim is artifactClaimForOwner (owner: producer)
  path is addressOutputPath (address)
  Referencing._finished (part: "layout", subject) has (text)
then
  Manifesting.intend (claim, content: text, medium: "text/html", path, producer)
```

### fullSite.deployment.StageRenderedFeed

Authored path: `fullSite.deployment.StageRenderedFeed`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 71.

```reaction
when Templating.evaluateSource (part: "feed", subject, output: content, status: "rendered")
where
  view "accepted configuration file" has (file)
  subject is pageSubjectForFile (file)
  view "accepted deployment settings" has (deploy)
  path is feedField (deploy, key: "path")
  Configuring._node (path: ["deploy", "feed"], subject: file) has (node)
  producer is routeOwnerForFile (file)
  claim is artifactClaimForNode (node)
then
  Manifesting.intend (claim, content, medium: "application/atom+xml", path, producer)
```

### fullSite.deployment.StageSitemap

Authored path: `fullSite.deployment.StageSitemap`.
- Covered by [Build](../design/compositions/Build.md), line 246.
- Covered by [Deployment](../design/compositions/Deployment.md), line 160.

```reaction
when Templating.evaluateSource (part: "sitemap", subject, output: content, status: "rendered")
where
  view "accepted configuration file" has (file)
  subject is pageSubjectForFile (file)
  view "accepted site settings" has (site)
  origin is hasSiteOrigin (site)
  origin is among [true]
  Configuring._node (path: ["deploy", "sitemap"], subject: file) has (node)
  producer is routeOwnerForFile (file)
  claim is artifactClaimForNode (node)
then
  Manifesting.intend (claim, content, medium: "application/xml", path: "sitemap.xml", producer)
```

### fullSite.rendering.BegunPageAttemptsFillBodies

Authored path: `fullSite.rendering.BegunPageAttemptsFillBodies`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 25.

```reaction
when Manifesting.beginAttempt (producer)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file) has (body, bodyLine)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "rendering selection for (file)" with (file)
  subject is pageSubjectForFile (file)
  trusted is trustedBodyPaths
then
  Templating.evaluateSource (context: former "body Liquid context for (file)" with (file), part: "body", source: body, sourceLine: bodyLine, sourceName: path, subject, trusted)
```

### fullSite.rendering.ConvertedBodiesScan

Authored path: `fullSite.rendering.ConvertedBodiesScan`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 49.

```reaction
when Converting.convert (part: "body", subject: file, output: text, status: "converted")
where
  producer is routeOwnerForFile (file)
  Manifesting._openFor (producer)
  subject is pageSubjectForFile (file)
then
  Referencing.scan (part: "body", subject, text)
```

### fullSite.rendering.DiagnoseAndAbortBodyConversionFailures

Authored path: `fullSite.rendering.DiagnoseAndAbortBodyConversionFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 136.

```reaction
when Converting.convert (part: "body", subject: file, code, detail: message, status: "failed")
where
  view "authored routed page" has (file, path)
then
  Diagnosing.report (code, message, scope: "rendering", severity: "error", source: path)
```

### fullSite.rendering.DiagnoseAndAbortBodyConversionFailures#2

Authored path: `fullSite.rendering.DiagnoseAndAbortBodyConversionFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 136.

```reaction
when Diagnosing.report (code, message, scope: "rendering", severity: "error", source: path), asked by fullSite.rendering.DiagnoseAndAbortBodyConversionFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures

Authored path: `fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 128.

```reaction
when Templating.evaluateSource (part: "body", subject, code, column, line, message, source: reported, status: "failed")
where
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
  source is fallbackDiagnosticSource (fallback: path, reported)
then
  Diagnosing.report (code, column, line, message, scope: path, severity: "error", source)
```

### fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures#2

Authored path: `fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 128.

```reaction
when Diagnosing.report (code, column, line, message, scope: path, severity: "error", source), asked by fullSite.rendering.DiagnoseAndAbortBodyTemplateFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures

Authored path: `fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 130.

```reaction
when Templating.evaluateTemplate (part: "layout", subject, code, column, line, message, source: reported, status: "failed")
where
  view "authored routed page" has (file, path)
  subject is pageSubjectForFile (file)
  source is fallbackDiagnosticSource (fallback: path, reported)
then
  Diagnosing.report (code, column, line, message, scope: path, severity: "error", source)
```

### fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures#2

Authored path: `fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 130.

```reaction
when Diagnosing.report (code, column, line, message, scope: path, severity: "error", source), asked by fullSite.rendering.DiagnoseAndAbortLayoutTemplateFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.DiagnoseAndAbortPageManifestFailures

Authored path: `fullSite.rendering.DiagnoseAndAbortPageManifestFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 139.

```reaction
when Manifesting.intend (path: artifact, producer, code, detail: message, status)
where
  status is among ["contested", "invalid"]
  view "authored routed page" has (owner: producer, path)
then
  Diagnosing.report (code, message, scope: artifact, severity: "error", source: path)
```

### fullSite.rendering.DiagnoseAndAbortPageManifestFailures:abort#2

Authored path: `fullSite.rendering.DiagnoseAndAbortPageManifestFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 139.

```reaction
when Diagnosing.report (code, message, scope: artifact, severity: "error", source: path, diagnostic), asked by fullSite.rendering.DiagnoseAndAbortPageManifestFailures
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.DiagnoseAndAbortPageManifestFailures:related#2

Authored path: `fullSite.rendering.DiagnoseAndAbortPageManifestFailures`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 139.

```reaction
when Diagnosing.report (code, message, scope: artifact, severity: "error", source: path, diagnostic), asked by fullSite.rendering.DiagnoseAndAbortPageManifestFailures
where
  code is among ["PATH_CONTESTED"]
  Manifesting._producers (path: artifact) has (producer: other)
  no view "authored routed page" has (owner: other, path)
  view "display label for (owner)" with (owner: other) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.rendering.FilledBodiesConvert

Authored path: `fullSite.rendering.FilledBodiesConvert`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 43.

```reaction
when Templating.evaluateSource (part: "body", subject, output: source, status: "rendered")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Manifesting._openFor (producer)
  view "rendering selection for (file)" with (file) has (profileName)
  Converting._profile (name: profileName) has (profile)
then
  Converting.convert (part: "body", profile, source, subject: file)
```

### fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort

Authored path: `fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 38.

```reaction
when Manifesting.beginAttempt (producer)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "invalid rendering selection for (file)" with (file) has (code, detail)
then
  Diagnosing.report (code, message: detail, scope: "rendering", severity: "error", source: path)
```

### fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort#2

Authored path: `fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 38.

```reaction
when Diagnosing.report (code, message: detail, scope: "rendering", severity: "error", source: path), asked by fullSite.rendering.InvalidPageSelectionsDiagnoseAndAbort
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort

Authored path: `fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 46.

```reaction
when Templating.evaluateSource (part: "body", subject, status: "rendered")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "rendering selection for (file)" with (file) has (profileName)
  no Converting._profile (name: profileName)
then
  Diagnosing.report (code: "PROFILE_NOT_FOUND", message: "The selected rendering profile is not defined.", scope: "rendering", severity: "error", source: path)
```

### fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort#2

Authored path: `fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 46.

```reaction
when Diagnosing.report (code: "PROFILE_NOT_FOUND", message: "The selected rendering profile is not defined.", scope: "rendering", severity: "error", source: path), asked by fullSite.rendering.MissingBodyProfilesDiagnoseAndAbort
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort

Authored path: `fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 68.

```reaction
when Referencing.scan (part: "body", subject, completed: true)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "rendering selection for (file)" with (file) has (templateName)
  no Templating._template (name: templateName)
then
  Diagnosing.report (code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined.", scope: "rendering", severity: "error", source: path)
```

### fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort#2

Authored path: `fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 68.

```reaction
when Diagnosing.report (code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined.", scope: "rendering", severity: "error", source: path), asked by fullSite.rendering.MissingBodyScansLayoutsDiagnoseAndAbort
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort

Authored path: `fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 70.

```reaction
when Referencing.resolve (completed: true, part: "body", status: "resolved", subject)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "rendering selection for (file)" with (file) has (templateName)
  no Templating._template (name: templateName)
then
  Diagnosing.report (code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined.", scope: "rendering", severity: "error", source: path)
```

### fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort#2

Authored path: `fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 70.

```reaction
when Diagnosing.report (code: "TEMPLATE_NOT_FOUND", message: "The selected page template is not defined.", scope: "rendering", severity: "error", source: path), asked by fullSite.rendering.MissingResolvedLayoutsDiagnoseAndAbort
where
  view "authored routed page" has (owner: producer, path)
  Manifesting._latestAttempt (producer) has (attempt, state)
  state is among ["OPEN", "ABORTED"]
then
  Manifesting.abortAttempt (attempt, producer)
```

### fullSite.rendering.OpenManifestBeginsPageAttempts

Authored path: `fullSite.rendering.OpenManifestBeginsPageAttempts`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 12.

```reaction
when Manifesting.open ()
where
  view "authored routed page" has (owner)
then
  Manifesting.beginAttempt (producer: owner)
```

### fullSite.rendering.RenderedLayoutsScan

Authored path: `fullSite.rendering.RenderedLayoutsScan`.
- Covered by [Deployment](../design/compositions/Deployment.md), line 136.
- Covered by [Rendering](../design/compositions/Rendering.md), line 74.

```reaction
when Templating.evaluateTemplate (part: "layout", subject, output: text, status: "rendered")
then
  Referencing.scan (part: "layout", subject, text)
```

### fullSite.rendering.ResolvedBodyScansRenderLayouts

Authored path: `fullSite.rendering.ResolvedBodyScansRenderLayouts`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 60.

```reaction
when Referencing.resolve (completed: true, part: "body", status: "resolved", subject)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Manifesting._openFor (producer)
  view "rendering selection for (file)" with (file) has (templateName)
  Templating._template (name: templateName) has (template)
  trusted is trustedLayoutPaths
then
  Templating.evaluateTemplate (context: former "layout Liquid context for (file)" with (file), part: "layout", subject, template, trusted)
```

### fullSite.rendering.ResolvedLayoutScansStagePages

Authored path: `fullSite.rendering.ResolvedLayoutScansStagePages`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 84.

```reaction
when Referencing.resolve (completed: true, part: "layout", status: "resolved", subject)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path: sourcePath)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer) has (address)
  matches is patternMatches (path: sourcePath, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Manifesting._openFor (producer) has (attempt)
  Referencing._finished (part: "layout", subject) has (text)
  path is addressOutputPath (address)
  claim is artifactClaimForOwner (owner: producer)
then
  Manifesting.intend (attempt, claim, content: text, medium: "text/html", path, producer)
```

### fullSite.rendering.SettledBodyScansRenderLayouts

Authored path: `fullSite.rendering.SettledBodyScansRenderLayouts`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 58.

```reaction
when Referencing.scan (part: "body", subject, completed: true)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Manifesting._openFor (producer)
  view "rendering selection for (file)" with (file) has (templateName)
  Templating._template (name: templateName) has (template)
  trusted is trustedLayoutPaths
then
  Templating.evaluateTemplate (context: former "layout Liquid context for (file)" with (file), part: "layout", subject, template, trusted)
```

### fullSite.rendering.SettledLayoutScansStagePages

Authored path: `fullSite.rendering.SettledLayoutScansStagePages`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 82.

```reaction
when Referencing.scan (part: "layout", subject, completed: true)
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path: sourcePath)
  subject is pageSubjectForFile (file)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer) has (address)
  matches is patternMatches (path: sourcePath, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Manifesting._openFor (producer) has (attempt)
  Referencing._finished (part: "layout", subject) has (text)
  path is addressOutputPath (address)
  claim is artifactClaimForOwner (owner: producer)
then
  Manifesting.intend (attempt, claim, content: text, medium: "text/html", path, producer)
```

### fullSite.rendering.StagedPageHtmlCommitsAttempt

Authored path: `fullSite.rendering.StagedPageHtmlCommitsAttempt`.
- Covered by [Rendering](../design/compositions/Rendering.md), line 91.

```reaction
when Manifesting.intend (attempt, claim, path, producer, status: "staged")
where
  claim is artifactClaimForOwner (owner: producer)
  Manifesting._openFor (producer) has (attempt)
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path: sourcePath)
  producer is routeOwnerForFile (file)
  Routing._address (owner: producer) has (address)
  matches is patternMatches (path: sourcePath, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  path is addressOutputPath (address)
then
  Manifesting.commitAttempt (attempt, producer)
```

### fullSite.sessions.AnnounceMisuse

Authored path: `fullSite.sessions.AnnounceMisuse`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 159.
- Covered by [Sessions](../design/compositions/Sessions.md), line 172.

```reaction
when RequestBoundary.request (path: "/cli/misuse", requestId)
where
  text is syncpressMisuse
then
  Commanding.writeLine (stream: "error", text)
```

### fullSite.sessions.AnnounceMisuse#2

Authored path: `fullSite.sessions.AnnounceMisuse`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 159.
- Covered by [Sessions](../design/compositions/Sessions.md), line 172.

```reaction
when Commanding.writeLine (stream: "error", text), asked by fullSite.sessions.AnnounceMisuse
where
  earlier, RequestBoundary.request (path: "/cli/misuse", requestId)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sessions.AnnounceUsage

Authored path: `fullSite.sessions.AnnounceUsage`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 156.
- Covered by [Sessions](../design/compositions/Sessions.md), line 171.

```reaction
when RequestBoundary.request (path: "/cli/usage", requestId)
where
  text is syncpressUsage
then
  Commanding.writeLine (stream: "output", text)
```

### fullSite.sessions.AnnounceUsage#2

Authored path: `fullSite.sessions.AnnounceUsage`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 156.
- Covered by [Sessions](../design/compositions/Sessions.md), line 171.

```reaction
when Commanding.writeLine (stream: "output", text), asked by fullSite.sessions.AnnounceUsage
where
  earlier, RequestBoundary.request (path: "/cli/usage", requestId)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sessions.AttendSiteWatch

Authored path: `fullSite.sessions.AttendSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 27.
- Covered by [Sessions](../design/compositions/Sessions.md), line 35.

```reaction
when RequestBoundary.request (path: "/watch/attend", requestId, watch, within)
then
  Watching.waitForChange (watch, within)
```

### fullSite.sessions.AttendSiteWatch#2

Authored path: `fullSite.sessions.AttendSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 27.
- Covered by [Sessions](../design/compositions/Sessions.md), line 35.

```reaction
when Watching.waitForChange (watch, within, changed, watching), asked by fullSite.sessions.AttendSiteWatch
where
  earlier, RequestBoundary.request (path: "/watch/attend", requestId, watch, within)
then
  RequestBoundary.respond (changed, requestId, watching)
```

### fullSite.sessions.CloseSiteServer

Authored path: `fullSite.sessions.CloseSiteServer`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 101.
- Covered by [Sessions](../design/compositions/Sessions.md), line 107.

```reaction
when RequestBoundary.request (path: "/serve/close", requestId, server)
then
  Serving.close (server)
```

### fullSite.sessions.CloseSiteServer#2

Authored path: `fullSite.sessions.CloseSiteServer`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 101.
- Covered by [Sessions](../design/compositions/Sessions.md), line 107.

```reaction
when Serving.close (server), asked by fullSite.sessions.CloseSiteServer
where
  earlier, RequestBoundary.request (path: "/serve/close", requestId, server)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sessions.CloseSiteWatch

Authored path: `fullSite.sessions.CloseSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 30.
- Covered by [Sessions](../design/compositions/Sessions.md), line 36.

```reaction
when RequestBoundary.request (path: "/watch/close", requestId, watch)
then
  Watching.close (watch)
```

### fullSite.sessions.CloseSiteWatch#2

Authored path: `fullSite.sessions.CloseSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 30.
- Covered by [Sessions](../design/compositions/Sessions.md), line 36.

```reaction
when Watching.close (watch), asked by fullSite.sessions.CloseSiteWatch
where
  earlier, RequestBoundary.request (path: "/watch/close", requestId, watch)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sessions.HoldUntilStopped

Authored path: `fullSite.sessions.HoldUntilStopped`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 164.
- Covered by [Sessions](../design/compositions/Sessions.md), line 174.

```reaction
when RequestBoundary.request (path: "/cli/hold", requestId)
then
  Holding.awaitStop ()
```

### fullSite.sessions.HoldUntilStopped#2

Authored path: `fullSite.sessions.HoldUntilStopped`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 164.
- Covered by [Sessions](../design/compositions/Sessions.md), line 174.

```reaction
when Holding.awaitStop (reason), asked by fullSite.sessions.HoldUntilStopped
where
  earlier, RequestBoundary.request (path: "/cli/hold", requestId)
then
  RequestBoundary.respond (reason, requestId)
```

### fullSite.sessions.InterpretCommandLine

Authored path: `fullSite.sessions.InterpretCommandLine`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 146.
- Covered by [Sessions](../design/compositions/Sessions.md), line 170.

```reaction
when RequestBoundary.request (arguments: supplied, path: "/cli/interpret", requestId)
then
  Commanding.captureArguments (arguments: supplied)
```

### fullSite.sessions.InterpretCommandLine:invalid#2

Authored path: `fullSite.sessions.InterpretCommandLine`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 146.
- Covered by [Sessions](../design/compositions/Sessions.md), line 170.

```reaction
when Commanding.captureArguments (arguments: supplied, words), asked by fullSite.sessions.InterpretCommandLine
where
  no view "the Syncpress command represented by words (words)" with (words)
  earlier, RequestBoundary.request (arguments: supplied, path: "/cli/interpret", requestId)
then
  RequestBoundary.respond (error: "INVALID_USAGE", requestId)
```

### fullSite.sessions.InterpretCommandLine:recognized#2

Authored path: `fullSite.sessions.InterpretCommandLine`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 146.
- Covered by [Sessions](../design/compositions/Sessions.md), line 170.

```reaction
when Commanding.captureArguments (arguments: supplied, words), asked by fullSite.sessions.InterpretCommandLine
where
  view "the Syncpress command represented by words (words)" with (words)
  earlier, RequestBoundary.request (arguments: supplied, path: "/cli/interpret", requestId)
then
  RequestBoundary.respond (requestId, words)
```

### fullSite.sessions.OpenSiteServer:loopback

Authored path: `fullSite.sessions.OpenSiteServer`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 83.
- Covered by [Sessions](../design/compositions/Sessions.md), line 105.

```reaction
when RequestBoundary.request (host, path: "/serve/open", port, requestId)
where
  admitted is isLoopbackHost (host)
  admitted is among [true]
  bindHost is normalizeLoopbackHost (host)
then
  Serving.open (host: bindHost, port)
```

### fullSite.sessions.OpenSiteServer:loopback#2

Authored path: `fullSite.sessions.OpenSiteServer`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 83.
- Covered by [Sessions](../design/compositions/Sessions.md), line 105.

```reaction
when Serving.open (host: bindHost, port, result.host: boundHost, result.port: boundPort, server), asked by fullSite.sessions.OpenSiteServer:loopback
where
  earlier, RequestBoundary.request (host, path: "/serve/open", port, requestId)
then
  RequestBoundary.respond (host: boundHost, port: boundPort, requestId, server)
```

### fullSite.sessions.OpenSiteServer:non-loopback

Authored path: `fullSite.sessions.OpenSiteServer`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 83.
- Covered by [Sessions](../design/compositions/Sessions.md), line 105.

```reaction
when RequestBoundary.request (host, path: "/serve/open", port, requestId)
where
  admitted is isLoopbackHost (host)
  admitted is among [false]
then
  RequestBoundary.respond (error: "NON_LOOPBACK_HOST", requestId)
```

### fullSite.sessions.OpenSiteWatch

Authored path: `fullSite.sessions.OpenSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 34.

```reaction
when RequestBoundary.request (directory, output, path: "/watch/open", requestId, settling)
where
  prefix is publicationTransactionPrefix (destination: output)
then
  Watching.open (directory, excluded: output, prefix, settling)
```

### fullSite.sessions.OpenSiteWatch#2

Authored path: `fullSite.sessions.OpenSiteWatch`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 34.

```reaction
when Watching.open (directory, excluded: output, prefix, settling, watch), asked by fullSite.sessions.OpenSiteWatch
where
  earlier, RequestBoundary.request (directory, output, path: "/watch/open", requestId, settling)
then
  RequestBoundary.respond (requestId, watch)
```

### fullSite.sessions.PublishSiteOutput

Authored path: `fullSite.sessions.PublishSiteOutput`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 97.
- Covered by [Sessions](../design/compositions/Sessions.md), line 106.

```reaction
when RequestBoundary.request (directory, path: "/serve/publish", requestId, server)
then
  Serving.serveDirectory (directory, server)
```

### fullSite.sessions.PublishSiteOutput#2

Authored path: `fullSite.sessions.PublishSiteOutput`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 97.
- Covered by [Sessions](../design/compositions/Sessions.md), line 106.

```reaction
when Serving.serveDirectory (directory, server, readers), asked by fullSite.sessions.PublishSiteOutput
where
  earlier, RequestBoundary.request (directory, path: "/serve/publish", requestId, server)
then
  RequestBoundary.respond (readers, requestId)
```

### fullSite.sessions.SetCommandLineExit

Authored path: `fullSite.sessions.SetCommandLineExit`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 166.
- Covered by [Sessions](../design/compositions/Sessions.md), line 175.

```reaction
when RequestBoundary.request (code, path: "/cli/exit", requestId)
then
  Commanding.setExitStatus (code)
```

### fullSite.sessions.SetCommandLineExit#2

Authored path: `fullSite.sessions.SetCommandLineExit`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 166.
- Covered by [Sessions](../design/compositions/Sessions.md), line 175.

```reaction
when Commanding.setExitStatus (code), asked by fullSite.sessions.SetCommandLineExit
where
  earlier, RequestBoundary.request (code, path: "/cli/exit", requestId)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sessions.WriteCommandLine

Authored path: `fullSite.sessions.WriteCommandLine`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 162.
- Covered by [Sessions](../design/compositions/Sessions.md), line 173.

```reaction
when RequestBoundary.request (path: "/cli/write", requestId, stream, text)
then
  Commanding.writeLine (stream, text)
```

### fullSite.sessions.WriteCommandLine#2

Authored path: `fullSite.sessions.WriteCommandLine`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 162.
- Covered by [Sessions](../design/compositions/Sessions.md), line 173.

```reaction
when Commanding.writeLine (stream, text), asked by fullSite.sessions.WriteCommandLine
where
  earlier, RequestBoundary.request (path: "/cli/write", requestId, stream, text)
then
  RequestBoundary.respond (requestId)
```

### fullSite.sources.ClaimPublishedPageRoutes:derived

Authored path: `fullSite.sources.ClaimPublishedPageRoutes`.
- Covered by [Sources](../design/compositions/Sources.md), line 76.

```reaction
when Layering.setLayers (subject: file)
where
  Filing._named (name: "content") has (root)
  Filing._file (file) has (path, root)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  owner is routeOwnerForFile (file)
  no Layering._value (path: ["build", "route"], subject: file)
  Filing._file (file) has (path)
  address is deriveAddress (path)
  nonempty is isNonemptyBoundaryText (value: address)
  nonempty is among [true]
then
  Routing.claim (address, owner)
```

### fullSite.sources.ClaimPublishedPageRoutes:explicit

Authored path: `fullSite.sources.ClaimPublishedPageRoutes`.
- Covered by [Sources](../design/compositions/Sources.md), line 76.

```reaction
when Layering.setLayers (subject: file)
where
  Filing._named (name: "content") has (root)
  Filing._file (file) has (path, root)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  owner is routeOwnerForFile (file)
  Layering._value (path: ["build", "route"], subject: file) has (value)
  valid is isStringLayerValue (value)
  valid is among [true]
  address is asStringLayerValue (value)
then
  Routing.claim (address, owner)
```

### fullSite.sources.ConvertRoutedPageExcerpts

Authored path: `fullSite.sources.ConvertRoutedPageExcerpts`.
- Covered by [Sources](../design/compositions/Sources.md), line 108.

```reaction
when Routing.claim (owner, status: "claimed")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  owner is routeOwnerForFile (file)
  Routing._address (owner)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file) has (body)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "accepted Markdown settings" has (markdown)
  separator is excerptSeparator (markdown)
  hasExcerpt is hasRawExcerpt (body, separator)
  hasExcerpt is among [true]
  Layering._resolved (subject: file) has (values: data)
  valid is pageSelectionValid (data, path)
  valid is among [true]
  profileName is selectPageProfile (data, path)
  Converting._profile (name: profileName) has (profile)
  source is selectRawExcerpt (body, separator)
then
  Converting.convert (part: "excerpt", profile, source, subject: file)
```

### fullSite.sources.DefineLoadedTemplates

Authored path: `fullSite.sources.DefineLoadedTemplates`.
- Covered by [Sources](../design/compositions/Sources.md), line 19.

```reaction
when Filing.replaceTreeFromDirectory (name: "templates", root, status: "loaded")
where
  Filing._under (prefix: "", root) has (file, path)
  Filing._text (file) has (text)
then
  Templating.define (name: path, source: text)
```

### fullSite.sources.DiagnoseCatalogIndexFailures

Authored path: `fullSite.sources.DiagnoseCatalogIndexFailures`.
- Covered by [Sources](../design/compositions/Sources.md), line 135.

```reaction
when Cataloging.index (path, code, detail, status: "invalid")
then
  Diagnosing.report (code, message: detail, scope: "cataloging", severity: "error", source: path)
```

### fullSite.sources.DiagnoseContentRouteClaims

Authored path: `fullSite.sources.DiagnoseContentRouteClaims`.
- Covered by [Sources](../design/compositions/Sources.md), line 96.

```reaction
when Routing.claim (owner, code, detail, holder, status)
where
  status is among ["taken", "invalid"]
  view "published content document" has (owner, path)
then
  Diagnosing.report (code, message: detail, scope: "routing", severity: "error", source: path)
```

### fullSite.sources.DiagnoseContentRouteClaims#2

Authored path: `fullSite.sources.DiagnoseContentRouteClaims`.
- Covered by [Sources](../design/compositions/Sources.md), line 96.

```reaction
when Diagnosing.report (code, message: detail, scope: "routing", severity: "error", source: path, diagnostic), asked by fullSite.sources.DiagnoseContentRouteClaims
where
  earlier, Routing.claim (owner, code, detail, holder, status)
  status is among ["taken"]
  view "display label for (owner)" with (owner: holder) has (label)
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing route owner", source: label)
```

### fullSite.sources.DiagnoseExcerptConversionFailures

Authored path: `fullSite.sources.DiagnoseExcerptConversionFailures`.
- Covered by [Sources](../design/compositions/Sources.md), line 120.

```reaction
when Converting.convert (part: "excerpt", subject: file, code, detail, status: "failed")
where
  Filing._file (file) has (path)
then
  Diagnosing.report (code, message: detail, scope: "excerpt", severity: "error", source: path)
```

### fullSite.sources.DiagnoseExcerptSelections:profile

Authored path: `fullSite.sources.DiagnoseExcerptSelections`.
- Covered by [Sources](../design/compositions/Sources.md), line 116.

```reaction
when Routing.claim (owner, status: "claimed")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  owner is routeOwnerForFile (file)
  Routing._address (owner)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file) has (body)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "accepted Markdown settings" has (markdown)
  separator is excerptSeparator (markdown)
  hasExcerpt is hasRawExcerpt (body, separator)
  hasExcerpt is among [true]
  Layering._resolved (subject: file) has (values: data)
  valid is pageSelectionValid (data, path)
  valid is among [true]
  profileName is selectPageProfile (data, path)
  no Converting._profile (name: profileName)
then
  Diagnosing.report (code: "PROFILE_NOT_FOUND", message: "The selected rendering profile is not defined.", scope: "excerpt", severity: "error", source: path)
```

### fullSite.sources.DiagnoseExcerptSelections:selection

Authored path: `fullSite.sources.DiagnoseExcerptSelections`.
- Covered by [Sources](../design/compositions/Sources.md), line 116.

```reaction
when Routing.claim (owner, status: "claimed")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  owner is routeOwnerForFile (file)
  Routing._address (owner)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file) has (body)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "accepted Markdown settings" has (markdown)
  separator is excerptSeparator (markdown)
  hasExcerpt is hasRawExcerpt (body, separator)
  hasExcerpt is among [true]
  Layering._resolved (subject: file) has (values: data)
  valid is pageSelectionValid (data, path)
  valid is among [false]
  code is pageSelectionError (data, path)
  detail is pageSelectionErrorDetail (data, path)
then
  Diagnosing.report (code, message: detail, scope: "excerpt", severity: "error", source: path)
```

### fullSite.sources.DiagnoseMalformedFrontMatter

Authored path: `fullSite.sources.DiagnoseMalformedFrontMatter`.
- Covered by [Sources](../design/compositions/Sources.md), line 39.

```reaction
when DocumentParsing.parseDocument (subject: file, code, column, detail, line, status: "malformed")
where
  Filing._file (file) has (path)
then
  Diagnosing.report (code, column, line, message: detail, scope: "sources", severity: "error", source: path)
```

### fullSite.sources.DiagnosePublicManifestFailures

Authored path: `fullSite.sources.DiagnosePublicManifestFailures`.
- Covered by [Sources](../design/compositions/Sources.md), line 150.

```reaction
when Manifesting.intend (path, producer, code, detail, status)
where
  status is among ["invalid", "contested"]
  Filing._named (name: "public") has (root)
  Filing._at (path, root) has (file)
  producer is routeOwnerForFile (file)
then
  Diagnosing.report (code, message: detail, scope: "public", severity: "error", source: path)
```

### fullSite.sources.DiagnosePublicManifestFailures#2

Authored path: `fullSite.sources.DiagnosePublicManifestFailures`.
- Covered by [Sources](../design/compositions/Sources.md), line 150.

```reaction
when Diagnosing.report (code, message: detail, scope: "public", severity: "error", source: path, diagnostic), asked by fullSite.sources.DiagnosePublicManifestFailures
where
  Manifesting._producers (path) has (producer: other)
  view "display label for (owner)" with (owner: other) has (label)
  earlier, Manifesting.intend (path, producer, code, detail, status)
  status is among ["contested"]
then
  Diagnosing.addRelatedLocation (diagnostic, note: "Competing output producer", source: label)
```

### fullSite.sources.DiagnoseTemplateDefinitionErrors

Authored path: `fullSite.sources.DiagnoseTemplateDefinitionErrors`.
- Covered by [Sources](../design/compositions/Sources.md), line 24.

```reaction
when Templating.define (name: path, code, column, line, message, status: "invalid")
then
  Diagnosing.report (code, column, line, message, scope: "templates", severity: "error", source: path)
```

### fullSite.sources.DiagnoseUnclaimableContentRoutes:non-text

Authored path: `fullSite.sources.DiagnoseUnclaimableContentRoutes`.
- Covered by [Sources](../design/compositions/Sources.md), line 83.
- Covered by [Sources](../design/compositions/Sources.md), line 88.
- Covered by [Sources](../design/compositions/Sources.md), line 92.

```reaction
when Layering.setLayers (subject: file)
where
  Filing._named (name: "content") has (root)
  Filing._file (file) has (path, root)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  Layering._value (path: ["build", "route"], subject: file) has (value)
  valid is isStringLayerValue (value)
  valid is among [false]
then
  Diagnosing.report (code: "INVALID_ADDRESS", message: "A configured route must be canonical text.", scope: "routing", severity: "error", source: path)
```

### fullSite.sources.DiagnoseUnclaimableContentRoutes:underivable

Authored path: `fullSite.sources.DiagnoseUnclaimableContentRoutes`.
- Covered by [Sources](../design/compositions/Sources.md), line 83.
- Covered by [Sources](../design/compositions/Sources.md), line 88.
- Covered by [Sources](../design/compositions/Sources.md), line 92.

```reaction
when Layering.setLayers (subject: file)
where
  Filing._named (name: "content") has (root)
  Filing._file (file) has (path, root)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  no Layering._value (path: ["build", "route"], subject: file)
  address is deriveAddress (path)
  address is among [""]
then
  Diagnosing.report (code: "INVALID_ADDRESS", message: "A canonical route could not be derived.", scope: "routing", severity: "error", source: path)
```

### fullSite.sources.DiagnoseUndecodableSourceText:document

Authored path: `fullSite.sources.DiagnoseUndecodableSourceText`.
- Covered by [Sources](../design/compositions/Sources.md), line 27.

```reaction
when Filing.replaceTreeFromDirectory (name, root, status: "loaded")
where
  name is among ["content"]
  view "authored content document file" has (file, path)
  no Filing._text (file)
then
  Diagnosing.report (code: "INVALID_ENCODING", message: "The content document is not valid UTF-8.", scope: "sources", severity: "error", source: path)
```

### fullSite.sources.DiagnoseUndecodableSourceText:template

Authored path: `fullSite.sources.DiagnoseUndecodableSourceText`.
- Covered by [Sources](../design/compositions/Sources.md), line 27.

```reaction
when Filing.replaceTreeFromDirectory (name, root, status: "loaded")
where
  name is among ["templates"]
  Filing._under (prefix: "", root) has (file, path)
  no Filing._text (file)
then
  Diagnosing.report (code: "INVALID_ENCODING", message: "The template is not valid UTF-8.", scope: "sources", severity: "error", source: path)
```

### fullSite.sources.IndexExcerptedPagesInCatalogs

Authored path: `fullSite.sources.IndexExcerptedPagesInCatalogs`.
- Covered by [Sources](../design/compositions/Sources.md), line 122.

```reaction
when Converting.convert (part: "excerpt", subject: file, status: "converted")
where
  view "authored routed page" has (file, path)
  Cataloging._catalogs () has (catalog)
then
  Cataloging.index (card: former "publication card for (file)" with (file), catalog, item: file, path, tiebreak: path)
```

### fullSite.sources.IndexUnexcerptedPagesInCatalogs

Authored path: `fullSite.sources.IndexUnexcerptedPagesInCatalogs`.
- Covered by [Sources](../design/compositions/Sources.md), line 128.

```reaction
when Routing.claim (owner, status: "claimed")
where
  Filing._named (name: "content") has (root)
  Filing._under (prefix: "", root) has (file, path)
  owner is routeOwnerForFile (file)
  Routing._address (owner)
  matches is patternMatches (path, pattern: "**/*.{md,html}")
  matches is among [true]
  DocumentParsing._document (subject: file) has (body)
  Layering._present (subject: file)
  Layering._flag (otherwise: true, path: ["build", "publish"], subject: file) has (value: true)
  view "accepted Markdown settings" has (markdown)
  separator is excerptSeparator (markdown)
  hasExcerpt is hasRawExcerpt (body, separator)
  hasExcerpt is among [false]
  Cataloging._catalogs () has (catalog)
then
  Cataloging.index (card: former "publication card for (file)" with (file), catalog, item: file, path, tiebreak: path)
```

### fullSite.sources.ParseLoadedContentDocuments

Authored path: `fullSite.sources.ParseLoadedContentDocuments`.
- Covered by [Sources](../design/compositions/Sources.md), line 35.

```reaction
when Filing.replaceTreeFromDirectory (name: "content", status: "loaded")
where
  view "authored content document file" has (file)
  Filing._text (file) has (text)
then
  DocumentParsing.parseDocument (subject: file, text)
```

### fullSite.sources.SetDocumentLayers

Authored path: `fullSite.sources.SetDocumentLayers`.
- Covered by [Sources](../design/compositions/Sources.md), line 53.

```reaction
when DocumentParsing.parseDocument (subject: file, status: "parsed")
then
  Layering.setLayers (layers: former "complete layer list for (file)" with (file), subject: file)
```

### fullSite.sources.StagePublicFilesOnManifestOpen

Authored path: `fullSite.sources.StagePublicFilesOnManifestOpen`.
- Covered by [Sources](../design/compositions/Sources.md), line 143.

```reaction
when Manifesting.open ()
where
  Filing._named (name: "public") has (root)
  Filing._under (prefix: "", root) has (file, path)
  Filing._file (file) has (content)
  producer is routeOwnerForFile (file)
  claim is artifactClaimForOwner (owner: producer)
then
  Manifesting.intend (claim, content, medium: "application/octet-stream", path, producer)
```

## Endpoint input contracts

Before recording an action ask, the boundary rejects a body that is not an
object or lacks a required key. The response uses `INVALID_INPUT` and names
the path or missing key. A declared default fills an absent key. Endpoints
not listed here have no explicit input contract.

- `/cli/exit` — requires `code`
- `/cli/interpret` — fills `arguments` with null when absent
- `/cli/write` — requires `stream`, `text`
- `/serve/close` — requires `server`
- `/serve/open` — requires `host`, `port`
- `/serve/publish` — requires `directory`, `server`
- `/site/build` — requires `directory`; fills `destination` with null when absent
- `/site/inspect` — requires `directory`, `target`
- `/watch/attend` — requires `watch`, `within`
- `/watch/close` — requires `watch`
- `/watch/open` — requires `directory`, `output`, `settling`
