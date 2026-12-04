# Manifesting

## Purpose

Hold a multi-producer in-memory output manifest through an explicit `open` to
`sealed` lifecycle, enforcing canonical path syntax, byte-equality coexistence,
claim conflict detection, and file-versus-directory disjointness, rather than
performing host filesystem reconciliation or URL routing.

## Principle

Ada opens a manifest. One producer intends `styles.css` directly. A page
producer opens attempt 1, stages `about/index.html` and a shared asset
`diagram.svg`, and commits atomically. A second producer intending identical
bytes at `diagram.svg` succeeds, while different bytes or a file at `about`
overlapping `about/index.html` returns status `contested` without altering
existing intents. A failing page aborts its open attempt, immediately releasing
its staged reservations; a duplicate abort or late intent carrying that exact
aborted attempt returns `already-closed` or `attempt-closed` without refusing,
and retracting a producer keeps its monotonic attempt counter so retired attempt
identities never reactivate. Once no attempts remain open, Ada seals the
manifest; later mutations are refused while inspection and installation read the
immutable committed manifest.

## Types

```types
external Producer
  Opaque identity of the entity producing output artifacts.

external Claim
  Opaque identity of a specific artifact claim within a producer, allowing one producer to hold distinct claims while rejecting conflicting bytes between distinct claims at one path.

opaque Bytes
  A finite byte sequence; copied on input and never exposed mutably by queries.

opaque Content
  Either `Bytes` or well-formed Unicode text encoded as UTF-8.

opaque IntendStatus
  One of `"staged"`, `"contested"`, `"invalid"`, or `"attempt-closed"`.

opaque CommitStatus
  One of `"committed"` or `"attempt-closed"`.

opaque AbortStatus
  One of `"aborted"` or `"already-closed"`.

Phase is IDLE or OPEN or SEALED
  Lifecycle phase of the manifest.

AttemptState is OPEN or COMMITTED or ABORTED
  Lifecycle state of a producer's latest attempt.
```

## State

```state
a Manifest with
  a Phase

a set of Attempts with
  a unique producer Producer
  a number Number
  an AttemptState

a set of Intents with
  a producer Producer
  a claim Claim
  a path String
  a content Bytes
  a digest String
  a medium String
  unique producer and claim and path

a set of StagedIntents with
  a producer Producer
  a claim Claim
  a path String
  a content Bytes
  a digest String
  a medium String
  an attempt Number
  unique producer and claim and path

Rule: canonical-paths: Every artifact path is a nonempty platform-neutral logical path of well-formed NFC-normalized Unicode segments separated by `/` containing no Unicode general-category `Cc` control character (U+0000–U+001F and U+007F–U+009F), no `.` or `..` segment, no backslash, and no leading, trailing, or repeated `/`; `intend` rejects any violating path with status `invalid` so no sealed manifest can contain one.
Rule: coexistence-and-overlap: Distinct coexisting `(producer, claim)` pairs may share a `path` only when their exact bytes agree (not digest equality alone); when multiple active `(producer, claim)` intents share a `path` with identical bytes (including multiple claims from the same `producer`), `medium` is chosen deterministically from the intent lowest in canonical `(Producer, Claim)` lexicographic identity order; no two coexisting paths may be ancestor and descendant, though an open attempt may replace its producer's own active file with descendants or active descendants with a file.
Rule: stable-identities: Intent identity is deterministically derived from `(producer, claim, path)` and survives replacement, retraction, and recreation; per-producer attempt numbers are strictly monotonic positive integers never deleted or reset by `retractProducer`, so retired `(producer, attempt)` pairs never reactivate.
Rule: lifecycle-gating: Producer mutations require `Manifest` phase `OPEN`; `seal` requires phase `OPEN` and zero `Attempts` in state `OPEN`; `SEALED` is terminal for a manifest instance.
Rule: byte-isolation: Content bytes are copied or UTF-8 encoded on input, digests are lowercase 64-character hexadecimal SHA-256 of exact stored bytes, and `_entries` returns independent byte copies.
```

## Actions

```actions
open () : returns (changed: Flag)
  where Manifest phase is SEALED
  then
    refuses OPEN_ALREADY_SEALED "A sealed manifest cannot be reopened."
  where Manifest phase is OPEN
  then
    keep Manifest phase OPEN with changed false
    returns changed
  where Manifest phase is IDLE
  then
    set Manifest phase to OPEN with changed true
    returns changed

beginAttempt (producer: Producer) : returns (producer: Producer, attempt: Number)
  where Manifest phase is not OPEN
  then
    refuses BEGIN_MANIFEST_NOT_OPEN "The manifest must be open before beginning an attempt."
  where Manifest phase is OPEN and producer's Attempt number is the greatest safe integer
  then
    refuses BEGIN_ATTEMPT_EXHAUSTED "This producer has no remaining safe attempt number."
  where Manifest phase is OPEN and producer has a remaining safe attempt number
  then
    create an Attempt record at 0 if absent, discard any unfinished StagedIntents for producer, increment number, and set attemptState to OPEN
    returns producer, attempt

intend (producer: Producer, claim: Claim, path: String, content: Content, medium: String, attempt?: Number) : returns (status: IntendStatus, intent?: Intent, path: String, digest?: String, code?: String, detail?: String)
  where Manifest phase is not OPEN
  then
    refuses INTEND_MANIFEST_NOT_OPEN "The manifest must be open to intend an artifact."
  where Manifest phase is OPEN and ((attempt is omitted and producer has an Attempt with attemptState OPEN) or (attempt is present and (producer has no Attempt, attempt does not equal producer's Attempt number, or producer's Attempt has attemptState COMMITTED)))
  then
    refuses INTEND_STALE_ATTEMPT "This producer attempt is not active."
  where Manifest phase is OPEN and attempt is present and producer has an Attempt whose number equals attempt and attemptState is ABORTED
  then
    leave manifest state unchanged and set status to attempt-closed with code ATTEMPT_CLOSED and detail
    returns status, intent, path, digest, code, detail
  where Manifest phase is OPEN, (attempt is omitted with producer having no OPEN Attempt or attempt equals producer's OPEN Attempt number), and (path is absolute, climbs outside root, or is noncanonical; content is neither Bytes nor well-formed text; or medium is not well-formed text)
  then
    leave manifest state unchanged and set status to invalid with code and detail
    returns status, intent, path, digest, code, detail
  where Manifest phase is OPEN, (attempt is omitted with producer having no OPEN Attempt or attempt equals producer's OPEN Attempt number), path/content/medium are valid, and (another coexisting (producer, claim) reserves path with different bytes or a coexisting reservation overlaps path as ancestor or descendant)
  then
    leave manifest state unchanged and set status to contested with code PATH_CONTESTED and detail
    returns status, intent, path, digest, code, detail
  where Manifest phase is OPEN, (attempt is omitted with producer having no OPEN Attempt or attempt equals producer's OPEN Attempt number), path/content/medium are valid, and no coexisting reservation conflicts or overlaps
  then
    copy or UTF-8 encode content, compute digest, upsert the intent in StagedIntents when an Attempt is OPEN or in Intents otherwise, preserve Intent identity, and set status to staged
    returns status, intent, path, digest, code, detail

commitAttempt (producer: Producer, attempt: Number) : returns (status: CommitStatus, producer: Producer, dropped: Number)
  where Manifest phase is not OPEN
  then
    refuses COMMIT_MANIFEST_NOT_OPEN "The manifest must be open to commit an attempt."
  where Manifest phase is OPEN and (producer has no Attempt or producer's Attempt has attemptState COMMITTED)
  then
    refuses COMMIT_NOT_OPEN "This producer has no open attempt."
  where Manifest phase is OPEN, producer has an Attempt in state OPEN or ABORTED, and attempt does not equal its number
  then
    refuses COMMIT_STALE_ATTEMPT "This producer attempt is no longer active."
  where Manifest phase is OPEN and producer has an Attempt whose number equals attempt and attemptState is ABORTED
  then
    leave active Intents unchanged and set status to attempt-closed with dropped 0
    returns status, producer, dropped
  where Manifest phase is OPEN and producer has an Attempt whose number equals attempt and attemptState is OPEN
  then
    atomically replace producer's active Intents with its StagedIntents, count previously active intents not replaced as dropped, set attemptState to COMMITTED, and set status to committed
    returns status, producer, dropped

abortAttempt (producer: Producer, attempt: Number) : returns (status: AbortStatus, producer: Producer, discarded: Number)
  where Manifest phase is not OPEN
  then
    refuses ABORT_MANIFEST_NOT_OPEN "The manifest must be open to abort an attempt."
  where Manifest phase is OPEN and (producer has no Attempt or attempt does not equal producer's Attempt number)
  then
    refuses ABORT_STALE_ATTEMPT "This producer attempt is no longer active."
  where Manifest phase is OPEN and producer has an Attempt whose number equals attempt and attemptState is COMMITTED
  then
    refuses ABORT_ALREADY_COMMITTED "A committed attempt cannot be aborted."
  where Manifest phase is OPEN and producer has an Attempt whose number equals attempt and attemptState is ABORTED
  then
    leave manifest state unchanged and set status to already-closed with discarded 0
    returns status, producer, discarded
  where Manifest phase is OPEN and producer has an Attempt whose number equals attempt and attemptState is OPEN
  then
    delete all StagedIntents for producer as discarded, set attemptState to ABORTED without changing active Intents, and set status to aborted
    returns status, producer, discarded

retractProducer (producer: Producer) : returns (producer: Producer, count: Number)
  where Manifest phase is not OPEN
  then
    refuses RETRACT_MANIFEST_NOT_OPEN "The manifest must be open to retract a producer."
  where Manifest phase is OPEN
  then
    remove every active Intent and StagedIntent for producer as count, and if producer has an Attempt record retain its monotonic number while setting attemptState to ABORTED
    returns producer, count

seal () : returns (count: Number, changed: Flag)
  where Manifest phase is IDLE
  then
    refuses SEAL_NOT_OPEN "The manifest must be open before sealing."
  where Manifest phase is OPEN and any Attempt has attemptState OPEN
  then
    refuses SEAL_ATTEMPTS_OPEN "The manifest cannot be sealed while producer attempts remain open."
  where Manifest phase is SEALED
  then
    count unique active paths as count with changed false
    returns count, changed
  where Manifest phase is OPEN and no Attempt has attemptState OPEN
  then
    set Manifest phase to SEALED and count unique active paths as count with changed true
    returns count, changed
```

## Queries

```queries
_phase () : one (phase: Phase)
  answers the current lifecycle Phase of the Manifest

_intent (path: String) : optional (digest: String, medium: String)
  answers active committed intent metadata at exact canonical path (ignoring staged intents; when multiple active (producer, claim) intents share identical bytes with different media, the intent lowest in canonical (Producer, Claim) lexicographic order supplies medium)
  answers no row when path is invalid, noncanonical, or has no active intent

_claim (producer: Producer, claim: Claim, path: String) : optional (digest: String, medium: String)
  answers active committed intent metadata for the exact (producer, claim, path) tuple (ignoring staged intents)
  answers no row when no active intent exists for that exact producer, claim, and canonical path

_producers (path: String) : many (producer: Producer)
  answers active producers whose exact, ancestor, or descendant reservation contests canonical path (falling back to staged producers only when no active reservation contests path)
  answers no rows when path is invalid or uncontested
  orders rows by canonical Producer identity

_byProducer (producer: Producer) : many (path: String, claim: Claim, digest: String, medium: String)
  answers all active committed intents belonging to producer (ignoring staged intents)
  answers no rows when producer has no active intents
  orders rows by path in ascending UTF-8 byte order, then canonical Claim identity

_open () : many (producer: Producer, attempt: Number)
  answers every producer whose Attempt has attemptState OPEN
  answers no rows when no Attempt is OPEN
  orders rows by canonical Producer identity

_openFor (producer: Producer) : optional (attempt: Number)
  answers the attempt number for producer when its Attempt has attemptState OPEN
  answers no row when producer has no OPEN Attempt

_latestAttempt (producer: Producer) : optional (attempt: Number, state: AttemptState)
  answers the latest attempt number and AttemptState (OPEN, COMMITTED, or ABORTED) for producer
  answers no row when producer has never begun an Attempt

_entries () : many (path: String, content: Bytes, digest: String, medium: String)
  answers the deduplicated active file tree with independent copied Bytes for each unique committed path (using lowest canonical (Producer, Claim) lexicographic order for medium when shared)
  answers no rows when no active intents exist
  orders rows by path in ascending UTF-8 byte order
```
