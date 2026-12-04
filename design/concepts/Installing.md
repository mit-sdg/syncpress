# Installing

## Purpose

Inspect a host destination directory and replace its contents with a complete
canonical file tree via a sibling-directory swap while computing exact change
counts and attempting restoration on install failure, rather than tracking
artifact producers or resolving competing output claims.

## Principle

Ada directs Installing at `/srv/site/dist` with sibling transaction prefix
`/srv/site/.dist.installing-`. Installing inspects the directory without
creating it when absent and remembers its existing files. She then installs a
complete tree containing `index.html` and `styles.css`. Installing writes the
tree into a sibling transaction directory, moves the prior destination aside,
swaps the prepared tree into place, removes obsolete files and empty
directories, and reports exact `written`, `replaced`, `kept`, and `removed`
counts. Repeating the same tree reports all files `kept`. If installation fails
after moving the prior destination aside, Installing attempts to restore it and
returns a failed status with its code.

## Types

```types
opaque Bytes
  A finite byte sequence; copied on input and never exposed mutably by queries.

opaque TreeEntry
  A canonical file record `{ path: String, content: Bytes }` where `path` is a nonempty platform-neutral logical path of well-formed NFC-normalized Unicode segments separated by `/` containing no Unicode general-category `Cc` control character (U+0000–U+001F and U+007F–U+009F), no `.` or `..` segment, no backslash, and no leading, trailing, or repeated `/`.

opaque Tree
  An ordinary dense list of `TreeEntry` records (`List<TreeEntry>`) with unique paths and no file-versus-directory ancestor/descendant overlap.

opaque EntryKind
  The host-observed kind of an existing non-directory destination entry.

opaque DestinationStatus
  One of `"directed"` or `"problem"`.

opaque InstallStatus
  One of `"none"`, `"installed"`, or `"failed"`. `"none"` is recorded only before any install; `install` returns `"installed"` or `"failed"`.
```

## State

```state
a Destination with
  an optional path String
  an optional prefix String

a set of ObservedEntries with
  a unique path String
  a kind EntryKind
  an optional content Bytes
  an optional digest String

an Installation with
  a status InstallStatus
  an optional written Number
  an optional replaced Number
  an optional kept Number
  an optional removed Number
  an optional code String
  an optional detail String

Rule: installation-record: `Installation` always holds the outcome of the latest `install`. It starts with status `"none"` and no counts, before any install. A successful install sets `"installed"` with its exact counts. An expected failure sets `"failed"` with its code and detail. Refusals never change `Installation`.
Rule: host-swap-limit: `install` prepares one complete sibling tree under `prefix`, serializes same-destination work in a process-local FIFO, verifies the snapshot, moves any prior destination aside, and renames the prepared tree into place; on failure it attempts restoration, though OS failure or process termination during the final renames can leave the destination absent with the prior tree in the transaction directory. Separate processes must not share a transaction prefix.
Rule: exact-byte-counts: `written`, `replaced`, `kept`, and `removed` compare exact stored bytes (never digest equality alone) against `ObservedEntries`.
Rule: host-paths: Destination and transaction prefix are nonempty native host paths supplied as well-formed Unicode text; `destination` may not be the filesystem root or an existing non-directory, and `prefix` must be a distinct sibling prefix under `destination`'s parent directory.
```

## Actions

```actions
configureDestination (destination: String, prefix: String) : returns (status: DestinationStatus, destination?: String, existing?: Number, code?: String, detail?: String)
  where destination or prefix is empty or malformed, destination is the filesystem root or an existing non-directory, or prefix is not a distinct sibling prefix
  then
    leave Destination and ObservedEntries unchanged and set status to problem with code INVALID_DESTINATION and detail
    returns status, destination, existing, code, detail
  where destination and prefix are valid and destination cannot be inspected on the host
  then
    leave Destination and ObservedEntries unchanged and set status to problem with code DESTINATION_UNAVAILABLE and detail
    returns status, destination, existing, code, detail
  where destination and prefix are valid and destination is absent or is an inspectable directory
  then
    leave an absent destination absent, replace ObservedEntries with every existing non-directory entry, record Destination path and prefix, and set status to directed with existing entry count
    returns status, destination, existing, code, detail

install (entries: Tree) : returns (status: InstallStatus, written?: Number, replaced?: Number, kept?: Number, removed?: Number, code?: String, detail?: String)
  where Destination has no directed path
  then
    refuses INSTALL_DESTINATION_NOT_DIRECTED "No destination has been directed."
  where Destination is directed and entries is not a valid canonical, duplicate-free, overlap-free Tree
  then
    leave ObservedEntries unchanged, set Installation to failed with code INSTALL_INVALID_TREE and detail
    returns status, written, replaced, kept, removed, code, detail
  where Destination is directed, entries is a valid Tree, and the host destination no longer matches ObservedEntries
  then
    leave ObservedEntries unchanged, set Installation to failed with code SNAPSHOT_MISMATCH and detail
    returns status, written, replaced, kept, removed, code, detail
  where Destination is directed, entries is a valid Tree, the snapshot matches, and preparing or swapping the destination tree fails on the host, and restoring the prior destination succeeds
  then
    restore the prior destination without advancing ObservedEntries, set Installation to failed with code INSTALLATION_FAILED and detail
    returns status, written, replaced, kept, removed, code, detail
  where Destination is directed, entries is a valid Tree, the snapshot matches, and preparing or swapping the destination tree fails on the host, and restoring the prior destination also fails
  then
    leave ObservedEntries unchanged, set Installation to failed with code RESTORATION_FAILED and detail
    returns status, written, replaced, kept, removed, code, detail
  where Destination is directed, entries is a valid Tree, the snapshot matches, and installation succeeds cleanly
  then
    prepare the complete sibling tree, install it in place of Destination, remove unintended entries and unneeded directories, compute written, replaced, kept, and removed by exact byte comparison, replace ObservedEntries with the installed files, and set Installation to installed with those four counts
    returns status, written, replaced, kept, removed, code, detail
```

## Queries

```queries
_destination () : optional (destination: String, prefix: String)
  answers the directed native destination path and transaction prefix
  answers no row before configureDestination succeeds

_installation () : one (status: InstallStatus, written?: Number, replaced?: Number, kept?: Number, removed?: Number, code?: String, detail?: String)
  answers the recorded outcome of the latest install: status `"none"` with no counts before any install, `"installed"` with exact counts after a successful install, or `"failed"` with its code and detail after an expected failure
  always answers exactly one row, because the record exists from the start

_observed () : many (path: String, kind: EntryKind, digest?: String)
  answers every recorded destination entry's observed path, kind, and SHA-256 digest when regular (never exposing mutable bytes)
  answers no rows when no destination is directed or the destination holds no entries
  orders rows by path in ascending UTF-8 byte order
```
