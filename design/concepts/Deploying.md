# Deploying

## Purpose

Own the ordered queue, historical snapshots, and preparation state of one
static deployment, so every returned current item is already active and later
work cannot begin before earlier work reaches a terminal outcome.

## Principle

Ada starts one policy containing a marker, redirects, pagination, a sitemap,
and a feed. Starting atomically activates and returns the marker. Completing,
rejecting, rejecting by owner or producer, and failing each current item
atomically activate the next item they return. Dividing an active pagination
plan atomically replaces it with numbered pages and activates the first page,
including one page for an empty collection. Preparation records independently
computed redirect documents, pagination contexts, sitemap documents, and feed
results without generating them. An invalid or originless feed result remains
active, cannot complete, and can be diagnosed and rejected so the queue
continues. The final outcome distinguishes a wholly completed queue from one
containing failed work.

## Types

```types
opaque Policy
  A host-supplied publishing policy record in the supported deployment shape.

opaque Value
  A host-supplied value accepted by the host structured-clone operation.

opaque Values
  A dense list of `Value` items (`List<Value>`), such as pagination card lists.

opaque Entries
  A host-supplied dense list of structured-cloneable identified-card records.

opaque Urls
  A host-supplied dense list of records containing absolute HTTP URLs.

opaque Kind
  One of `"nojekyll"`, `"redirect"`, `"pagination-plan"`, `"pagination-page"`, `"sitemap"`, or `"feed"`.

opaque Status
  One of `"pending"`, `"active"`, `"prepared"`, `"failed"`, or `"completed"`.

opaque State
  One of `"absent"`, `"active"`, `"failed"`, or `"completed"`.

opaque WorkRow
  Work-row vocabulary record with fields `work: Work`, `deployment: Deployment`, `kind: Kind`, `status: Status`, `owner?: String`, `producer?: String`, `path?: String`, `from?: String`, `to?: String`, `name?: String`, `collection?: String`, `perPage?: Number`, `route?: String`, `templateName?: String`, `title?: Value`, `template?: String`, `number?: Number`, `pages?: Number`, `address?: String`, `previous?: Value`, `next?: Value`, `cards?: Values`, `sourcePath?: String`, and `description?: Value`, where optional `title`, `description`, `previous`, and `next` have structured-cloneable `Value` domains (retained alongside the unchanged inline query projections).
```

## State

```state
a set of Deployments with
  a works seq of Work
  a position Number

a set of Work with
  a Deployment
  a kind Kind
  a status Status
  a snapshot Value

Rule: deployment-snapshots on start, divide, context, snapshotFeed, snapshotSitemap: A Deployment retains independent Policy and pagination-card snapshots. Context and snapshot actions return independent copies. Preparation results are returned rather than retained; only their declared Work transitions remain.
Rule: deployment-text-and-position: Owner, producer, template, name, collection, path, address, URL, code, non-null feed title and description, failure detail, returned failure message, and preparation content values are well-formed Unicode strings (`Text`), and deployment queue position is a nonnegative safe integer.
```

## Actions

```actions
start(policy: Policy) : returns (deployment: Deployment, work?: Work, completed: Flag)
  where policy does not have the supported deployment shape, contains an invalid or cyclic redirect, pagination route, or feed path, or repeats a redirect source or pagination name
  then
    refuses INVALID_POLICY "A deployment policy must have the supported publishing shape."
  where a deployment was already started
  then
    refuses DEPLOYMENT_ACTIVE "A deployment was already started."
  where no deployment was started
  then
    add work in declared precedence
    activate and return the first work, or completed true when policy produces none
    returns deployment, work, completed

complete(work: Work) : returns (deployment: Deployment, work?: Work, completed: Flag)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is pending, failed, or completed
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where work is active but is not marker work
  then
    refuses WORK_NOT_PREPARED "Deployment work must be prepared before completion."
  where work is an active marker or is prepared
  then
    make it completed, advance, and atomically activate and return the next work or completed true
    returns deployment, work, completed

reject(work: Work) : returns (deployment: Deployment, work?: Work, completed: Flag)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not active or prepared
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where work is active or prepared
  then
    make it failed, advance, and atomically activate and return the next work or completed true
    returns deployment, work, completed

rejectOwnerWork(owner: String) : returns (deployment: Deployment, work?: Work, completed: Flag)
  where the latest deployment has no current work for owner
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where the owner's work is not active or prepared
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where the owner's work is active or prepared
  then
    reject it and atomically activate and return the next work or completed true
    returns deployment, work, completed

rejectProducerWork(producer: String) : returns (deployment: Deployment, work?: Work, completed: Flag)
  where the latest deployment has no current work for producer
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where the producer's work is not active or prepared
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where the producer's work is active or prepared
  then
    reject it and atomically activate and return the next work or completed true
    returns deployment, work, completed

expandPagination(deployment: Deployment, work: Work, template: String, entries: Entries) : returns (deployment: Deployment, work: Work, pages: Number)
  where entries are not a dense list of structured-cloneable identified cards with routed URLs
  then
    refuses INVALID_ENTRIES "Deployment entries must be a dense list of structured-cloneable identified cards."
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active pagination plan
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where work is the active pagination plan
  then
    replace it atomically with at least one ordered pending page, activate the first page, and return it
    returns deployment, work, pages

prepareRedirect(work: Work, target: String, canonical: String, content: String) : returns (content: String)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active redirect
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where target and canonical are not a valid local or external projection of the configured target
  then
    refuses INVALID_REDIRECT "Redirect preparation requires a valid projection of its configured target."
  where content is not well-formed text
  then
    refuses INVALID_PREPARATION "Deployment preparation must match the current work snapshot."
  where work and preparation are valid
  then
    make it prepared and return the independently computed content
    returns content

preparePageContext(work: Work, context: Value) : returns (owner: String, template: String, context: Value)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active pagination page
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where context cannot be copied
  then
    refuses INVALID_CONTEXT "Deployment context values must be structured-cloneable."
  where work and context are valid
  then
    make it prepared and return an independent context with the work's owner and template
    returns owner, template, context

snapshotFeed(work: Work, site: Value, entries: Entries) : returns (work: Work, path: String, title: String | null, description: String | null, site: Value, entries: Entries)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active feed
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where entries are not a dense list of structured-cloneable identified cards
  then
    refuses INVALID_ENTRIES "Deployment entries must be a dense list of structured-cloneable identified cards."
  where the snapshot cannot be copied
  then
    refuses INVALID_PREPARATION "Deployment preparation must match the current work snapshot."
  where true
  then
    returns work, path, title, description, site, entries

prepareFeed(work: Work, preparation: Value) : returns (path: String, content: String, invalid: Number, valid: Flag, origin: Flag)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active feed
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where preparation does not contain the configured path, well-formed content, a nonnegative invalid count, and consistent validity and origin flags
  then
    refuses INVALID_PREPARATION "Deployment preparation must match the current work snapshot."
  where preparation has an origin and no invalid entries
  then
    make work prepared and return the independent preparation
    returns path, content, invalid, valid, origin
  where preparation is originless or has invalid entries
  then
    leave work active and return the independent preparation for diagnosis
    returns path, content, invalid, valid, origin

snapshotSitemap(work: Work, urls: Urls) : returns (work: Work, path: String, urls: Urls)
  where urls are not a dense list of absolute HTTP URL records
  then
    refuses INVALID_URLS "Sitemap URLs must be a dense list of absolute HTTP URL records."
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active sitemap
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where true
  then
    returns work, path, urls

prepareSitemap(work: Work, content: String) : returns (path: String, content: String)
  where work is not current
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where work is not the current active sitemap
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where content is not well-formed text
  then
    refuses INVALID_PREPARATION "Deployment preparation must match the current work snapshot."
  where work and preparation are valid
  then
    make it prepared and return its path and independently computed content
    returns path, content

failWork(producer: String, path: String, code: String, detail: String) : returns (deployment: Deployment, work?: Work, completed: Flag, path: String, code: String, message: String)
  where the latest deployment has no current work for producer
  then
    refuses WORK_NOT_CURRENT "Deployment work must be the current item."
  where the producer's work is not active or prepared
  then
    refuses WORK_NOT_ACTIVE "Deployment work must be active before this transition."
  where the producer's work is active or prepared
  then
    mark it failed, advance, atomically activate and return the next work or completed true, and return a path-prefixed message
    returns deployment, work, completed, path, code, message
```

## Queries

```queries
_work (work: Work) : optional (work: Work, deployment: Deployment, status: Status, kind: Kind, producer?: String, path?: String, owner?: String, from?: String, to?: String, name?: String, collection?: String, perPage?: Number, route?: String, templateName?: String, title?: String, template?: String, number?: Number, pages?: Number, address?: String, previous?: String, next?: String, cards?: Values, sourcePath?: String, description?: String)
  Returns no row for unknown work. Every work query includes only the fields
  defined for the work's kind; all other fields are absent. All query results
  are copies.

_forOwner (owner: String) : optional (work: Work, deployment: Deployment, status: Status, kind: Kind, producer?: String, path?: String, owner?: String, from?: String, to?: String, name?: String, collection?: String, perPage?: Number, route?: String, templateName?: String, title?: String, template?: String, number?: Number, pages?: Number, address?: String, previous?: String, next?: String, cards?: Values, sourcePath?: String, description?: String)
  Looks only in the sole deployment and uses `_work`'s kind-specific projection.
  Returns no row when that deployment has no work for the owner.

_forProducer (producer: String) : optional (work: Work, deployment: Deployment, status: Status, kind: Kind, producer?: String, path?: String, owner?: String, from?: String, to?: String, name?: String, collection?: String, perPage?: Number, route?: String, templateName?: String, title?: String, template?: String, number?: Number, pages?: Number, address?: String, previous?: String, next?: String, cards?: Values, sourcePath?: String, description?: String)
  Looks only in the sole deployment and uses `_work`'s kind-specific projection.
  Returns no row when that deployment has no work for the producer.

_current () : optional (work: Work, deployment: Deployment, status: Status, kind: Kind, producer?: String, path?: String, owner?: String, from?: String, to?: String, name?: String, collection?: String, perPage?: Number, route?: String, templateName?: String, title?: String, template?: String, number?: Number, pages?: Number, address?: String, previous?: String, next?: String, cards?: Values, sourcePath?: String, description?: String)
  Uses `_work`'s kind-specific projection and returns no row before a deployment
  starts or after its queue is exhausted. Queue order is marker, redirects by
  validated policy order, pagination by validated policy order and page number,
  sitemap, then feed.

_outcome () : one (state: State)
  Reports `absent` before a deployment starts, `active` while current work
  remains, `failed` when an exhausted queue contains failed work, and `completed`
  otherwise. A true `completed` flag returned by an action means only that the
  queue is exhausted; it does not imply a `completed` outcome.
```
