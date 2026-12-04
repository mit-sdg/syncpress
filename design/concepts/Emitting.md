# Emitting

## Purpose

Keep a destination holding exactly the intended files, without letting two
producers put different artifacts at one path or an unfinished replacement
disturb what is current.

## Principle

Ada points Emitting at a folder containing an old file. A producer opens an
attempt and stages two files. Nothing in the folder changes until the attempt
finishes; reconciling after it finishes writes both files and removes the old
one. A later attempt stages replacements and is abandoned; both earlier files
stay in place and its reserved paths become available immediately. A successful
attempt that names only one replaces that producer's complete set and lets the
other be removed. Two producers may share one path when their bytes agree, but
different bytes or a file-versus-directory overlap are refused. Retracting a
producer gives up all of its paths.

## Types

```types
opaque Bytes
  A finite byte sequence; Emitting copies byte content on input and never exposes mutable bytes from queries.

opaque Content
  Either `Bytes` or well-formed Unicode text encoded as UTF-8.

opaque Kind
  The host-supplied observed kind of an existing non-directory destination entry.
```

## State

```state
a Publication with
  an optional destination String
  an optional prefix String

a set of ProducerStates with
  a producer String
  an attempt Number
  an open Flag

a set of Intents with
  an intent Intent
  a producer String
  a claim String
  a path String
  a content Bytes
  a digest String
  a medium String
  an attempt Number

a set of StagedIntents with
  an intent Intent
  a producer String
  a claim String
  a path String
  a content Bytes
  a digest String
  a medium String
  an attempt Number

a set of Emitted with
  a path String
  a kind Kind
  an optional content Bytes
  an optional digest String

Rule: intent-keys: At most one active and one staged Intent exist per Producer and Path. Active Producers may share a Path only when their exact bytes agree. Replacing, retracting, or recreating a pair preserves its Intent identity.
Rule: publication-installation on configureDestination, reconcile: configureDestination records a destination only after complete inspection. reconcile prepares a complete sibling tree, serializes same-destination work in a process-local FIFO, and installs only after preparation and snapshot checks. Separate processes must not share a transaction prefix. Host failure may prevent restoration after the previous destination has moved.
Rule: paths-and-strings: Destination and transaction prefix are nonempty native host paths supplied as well-formed Unicode text (`Text`); an artifact path is a platform-neutral logical path of one or more NFC-normalized Unicode segments separated by `/` (each segment nonempty, Unicode scalar values only, neither `.` nor `..`, no backslash, NUL, ASCII control character, or DEL; absolute or climbing paths leave the destination and safe non-canonical spellings are invalid rather than normalized); an observed destination path is a relative JavaScript string that need not be canonical; producers and media are opaque well-formed Unicode strings (medium does not affect stored bytes); digests are lowercase 64-character hexadecimal SHA-256 digests of exact stored bytes; an Intent identity is deterministically derived from Producer and Path.
Rule: byte-equality-and-overlap: Emitting copies byte content and UTF-8-encodes text content; exact byte equality, not digest equality, decides whether producers or claims agree and whether a destination file is current; different claim identities under one Producer may share one Path only when their bytes agree; no two paths in one active or staged set may be ancestors or descendants, though a stage may replace its producer's active file with descendants or active descendants with a file.
```

## Actions

```actions
configureDestination(destination: String, prefix: String) : returns (destination: String, existing: Number)
  where destination or prefix is empty or malformed, destination is the filesystem root or an existing non-directory, or prefix is not a distinct sibling prefix
  then
    refuses INVALID_DESTINATION "A destination must name a directory other than the filesystem root."
  where destination cannot be inspected
  then
    refuses DESTINATION_UNAVAILABLE "The destination could not be inspected."
  where destination is absent or is an inspectable directory
  then
    leave an absent destination absent
    record every regular file and non-directory entry it currently holds
    replace the previously directed destination and transaction prefix only after inspection succeeds
    returns destination, existing

beginAttempt(producer: String) : returns (producer: String, attempt: Number)
  where producer is not well-formed text
  then
    refuses INVALID_PRODUCER "A producer identity must be well-formed text."
  where producer's attempt is the greatest safe integer
  then
    refuses ATTEMPT_EXHAUSTED "This producer has no remaining safe attempt number."
  where producer is valid and has a remaining attempt number
  then
    add a producer record at attempt zero if none exists
    abandon any unfinished staged intents
    raise its attempt and open an empty staged set
    returns producer, attempt

intend(producer: String, attempt?: Number, path: String, content: Content, medium: String, claim?: String | null) : returns (intent: Intent, path: String, digest: String)
  where producer, claim, path, content, and medium are valid, but producer has an open attempt not identified by attempt or has no open attempt and attempt is present
  then
    refuses STALE_ATTEMPT "This producer attempt is no longer active."
  where producer is not well-formed text
  then
    refuses INVALID_PRODUCER "A producer identity must be well-formed text."
  where a present claim is not well-formed text
  then
    refuses INVALID_CLAIM "An artifact claim identity must be well-formed text."
  where path is absolute or climbs outside the destination
  then
    refuses PATH_LEAVES_DESTINATION "An artifact path must stay inside the destination."
  where path is not canonical
  then
    refuses INVALID_PATH "An artifact path must use the canonical portable form."
  where content is neither bytes nor well-formed text
  then
    refuses INVALID_CONTENT "Artifact content must be bytes or well-formed text."
  where medium is not well-formed text
  then
    refuses INVALID_MEDIUM "An artifact medium must be well-formed text."
  where another producer or a different claim from this producer reserves path with different bytes, or a reservation that would coexist with this intent overlaps path as an ancestor or descendant
  then
    refuses PATH_CONTESTED "This artifact path conflicts with another intended artifact."
  where the artifact does not conflict
  then
    add the producer at attempt zero if absent
    use producer as claim when claim is omitted, undefined, or null
    copy or encode content and compute its digest
    replace this producer's intent for path in its open stage, or in its active set when no attempt is open
    keep the intent identity for producer and path
    returns intent, path, digest

commitAttempt(producer: String, attempt: Number) : returns (producer: String, dropped: Number)
  where producer is not well-formed text
  then
    refuses INVALID_PRODUCER "A producer identity must be well-formed text."
  where producer has no open attempt
  then
    refuses NOT_BEGUN "This producer has no open attempt."
  where attempt does not identify the open attempt
  then
    refuses STALE_ATTEMPT "This producer attempt is no longer active."
  where producer has an open attempt
  then
    atomically replace its active intents with its staged intents
    close the attempt
    returns producer, dropped

abortAttempt(producer: String, attempt: Number) : returns (producer: String, discarded: Number)
  where producer is not well-formed text
  then
    refuses INVALID_PRODUCER "A producer identity must be well-formed text."
  where producer has no open attempt
  then
    refuses NOT_BEGUN "This producer has no open attempt."
  where attempt does not identify the open attempt
  then
    refuses STALE_ATTEMPT "This producer attempt is no longer active."
  where producer has an open attempt
  then
    delete every staged intent and release its reservation
    close the attempt without changing its number or any active intent
    returns producer, discarded

retractProducer(producer: String) : returns (producer: String, count: Number)
  where producer is not well-formed text
  then
    refuses INVALID_PRODUCER "A producer identity must be well-formed text."
  where producer is valid
  then
    remove its producer record and every active or staged intent
    returns producer, count

reconcile() : returns (written: Number, replaced: Number, kept: Number, removed: Number)
  where no destination has been directed
  then
    refuses DESTINATION_NOT_DIRECTED "No destination has been directed."
  where the complete intended tree cannot be prepared, installed, or restored
  then
    leave retained intent state unchanged and attempt to restore the prior destination
    refuses RECONCILIATION_FAILED "The intended destination tree could not be installed."
  where reconciliation succeeds
  then
    prepare one complete tree from the active intents
    install it in place of the destination
    leave each byte-equal regular file current, replace each other intended entry, and remove each unintended entry
    remove structural directories that no intended path needs
    set emitted to the active intended paths, bytes, and digests
    produce the four artifact-entry counts
    returns written, replaced, kept, removed
```

## Queries

```queries
_intent (path: String) : optional (digest: String, medium: String)
  Reads active intents at the exact canonical Path and ignores staged intents.
  An invalid, noncanonical, or unreserved Path yields no row. Active Producers
  at one Path agree on exact bytes; when their media differ, the first Producer
  in ascending UTF-8 byte order supplies the medium. Emitting queries expose
  digests and metadata rather than retained content; none returns mutable Bytes.

_producers (path: String) : many (producer: String)
  Reports active Producers whose exact, ancestor, or descendant reservation
  contests the exact canonical Path. Only when no active reservation contests
  it are staged Producers reported. Invalid Paths yield no rows; Producers are
  in ascending UTF-8 byte order.

_byProducer (producer: String) : many (path: String, digest: String, medium: String)
  Reports only the Producer's active intents, in ascending UTF-8 byte order of
  Path. An invalid or unknown Producer yields no rows; staged intents are
  ignored.

_attempt (producer: String) : optional (attempt: Number)
  Reports the Producer's latest attempt number whether or not that attempt is
  open. An invalid or unknown Producer yields no row.

_open (producer: String) : optional (attempt: Number)
  Reports the latest attempt only while it is open. An invalid, unknown, or
  closed Producer yields no row.

_pending () : many (path: String, digest: String)
  Lists active artifacts whose emitted entry is absent, non-regular, or differs
  in exact bytes, in ascending UTF-8 byte order of Path.

_orphans () : many (path: String)
  Lists recorded destination entries with no active intent, in ascending UTF-8
  byte order of observed path.
```
