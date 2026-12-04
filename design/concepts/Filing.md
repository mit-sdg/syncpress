# Filing

## Purpose

Keep authoritative named byte trees and replace a host-backed tree only after
its complete readable contents are known, so readers never observe a partial
import.

## Principle

Ada loads a host directory called notes. Reading its page gives back the exact
bytes loaded, the same text when those bytes are UTF-8, and a stable
fingerprint. She changes one file, removes another, and loads notes again; the
surviving file keeps its identity, the omitted file disappears, and readers see
the new tree only after the whole load succeeds. A later load encounters a
symbolic link and reports a problem without changing the preceding tree. The
page can find a picture from `./picture.png`, but a link cannot climb outside
the logical tree.

## Types

```types
opaque Bytes
  A finite byte sequence; file content is always `Bytes`, Filing copies bytes on input and output, and the `changed` flag compares exact bytes rather than trusting digest equality.

opaque Status
  One of `"loaded"` or `"problem"`.

opaque ResolutionStatus
  One of `"found"`, `"missing"`, `"outside"`, `"nonlocal"`, `"invalid"`, or `"unknown-file"`.
```

## State

```state
a set of Roots with
  a name String

a set of Files with
  a root Root
  a path String
  a content Bytes
  a digest String

Rule: stable-identities on replaceTreeFromFile, replaceTreeFromDirectory, ensureRoot, putFile, putBase64File, discard: Each Name identifies one stable Root. Within a Root, each Path identifies one stable File, including after removal and recreation. Distinct Names and distinct (Root, Path) pairs have distinct identities.
Rule: host-load-snapshot on replaceTreeFromFile, replaceTreeFromDirectory: A host load reads every candidate byte before replacing its Root. A reported problem leaves the preceding Root unchanged. Concurrent host mutation may produce a problem or a mixed-time capture; the load is not a filesystem-wide snapshot or durable containment boundary.
Rule: names-and-host-paths: A Root name is an opaque JavaScript string (`ensureRoot` accepts any JavaScript string; host-loading actions require nonempty well-formed Unicode text); a host load source or directory is a native filesystem path supplied as nonempty well-formed text for one operation and is not retained as Filing state; host loads translate native paths to canonical logical paths before placing Files.
Rule: logical-paths-and-metadata: A File path is a platform-neutral logical path of one or more NFC-normalized Unicode segments separated by `/` (each segment nonempty, Unicode scalar values only, neither `.` nor `..`, no backslash, NUL, ASCII control character, or DEL, and no leading, trailing, or repeated `/`); a segment is one canonical path segment; a directory prefix is empty text (meaning a Root) or a canonical logical path; a resolution address is a well-formed Unicode string (`Text`) URI reference interpreted relative to a source File; a digest is the lowercase 64-character hexadecimal SHA-256 digest of exact File content; a problem code is a stable machine-readable well-formed text code and a host-load problem detail is well-formed Unicode text (`Text`).
```

## Actions

```actions
replaceTreeFromFile(name: String, source: String, path: String) : returns (status: Status, root?: Root, file?: File, digest?: String, count?: Number, changed?: Flag, code?: String, detail?: String)
  where name or source is not well-formed, non-empty text
  then
    refuses INVALID_SOURCE "A host load needs well-formed, non-empty name and source text."
  where path climbs outside root
  then
    refuses PATH_LEAVES_ROOT "A file path must stay inside its root."
  where path is not canonical
  then
    refuses INVALID_PATH "A file path must use the canonical portable form."
  where the host file is missing, unreadable, symbolic, or not ordinary
  then
    returns status, root, file, digest, count, changed, code, detail
  where true
  then
    replace the named tree with that one file and return status loaded, its identities, digest, count, and change flag
    returns status, root, file, digest, count, changed, code, detail

replaceTreeFromDirectory(name: String, directory: String) : returns (status: Status, root?: Root, count?: Number, changed?: Flag, code?: String, detail?: String)
  where name or directory is not well-formed, non-empty text
  then
    refuses INVALID_SOURCE "A host load needs well-formed, non-empty name and source text."
  where the directory is missing, unreadable, symbolic, or not a directory, or any descendant is unreadable, unnameable, symbolic, or not ordinary
  then
    returns status, root, count, changed, code, detail
  where true
  then
    replace the named tree with every read file and return status loaded, its root, count, and change flag
    returns status, root, count, changed, code, detail

ensureRoot(name: String) : returns (root: Root)
  where some root has name
  then
    produce that root
    returns root
  where no root has name
  then
    add a new root with name
    returns root

putFile(root: Root, path: String, content: Bytes) : returns (file: File, digest: String, changed: Flag)
  where root is absent
  then
    refuses ROOT_NOT_FOUND "There is no such root."
  where path climbs outside root
  then
    refuses PATH_LEAVES_ROOT "A file path must stay inside its root."
  where path is not canonical
  then
    refuses INVALID_PATH "A file path must use the canonical portable form."
  where some file has root and path
  then
    replace its content with a copy, keep its identity, and return whether its bytes changed
    returns file, digest, changed
  where no file has root and path
  then
    add a file with copied content and changed true
    returns file, digest, changed

putBase64File(root: Root, path: String, encoded: String) : returns (file: File, digest: String, changed: Flag)
  where encoded is not canonical Base64
  then
    refuses INVALID_ENCODING "Staged file content must use canonical Base64."
  where encoded is canonical Base64 and root is absent
  then
    refuses ROOT_NOT_FOUND "There is no such root."
  where encoded is canonical Base64 and path climbs outside root
  then
    refuses PATH_LEAVES_ROOT "A file path must stay inside its root."
  where encoded is canonical Base64 and path is not canonical
  then
    refuses INVALID_PATH "A file path must use the canonical portable form."
  where encoded, root, and path are valid
  then
    decode it to bytes and behave exactly as putFile with root, path, and those bytes
    returns file, digest, changed

discard(file: File) : returns (root: Root, path: String, name: String)
  where file is absent
  then
    refuses FILE_NOT_FOUND "There is no such file."
  where file is present
  then
    remove it and return its address and name
    returns root, path, name
```

## Queries

```queries
_root (root: Root) : optional (name: String)
  Uses exact Root identity and returns no row for an unknown or stale Root.

_named (name: String) : optional (root: Root)
  Uses the exact Name and returns no row when no Root has that Name.

_file (file: File) : optional (root: Root, path: String, name: String, content: Bytes, digest: String)
  Uses exact File identity and returns no row for an unknown or stale File.
  Stored content bytes are copied; no query exposes mutable retained storage.

_text (file: File) : optional (text: String)
  Decodes the complete current content as strict UTF-8 without changing stored
  bytes. An unknown or stale File, malformed or incomplete UTF-8, an encoded
  surrogate, or a value outside the Unicode scalar range yields no row. A
  leading byte-order mark is preserved as U+FEFF, and empty content yields empty
  text.

_at (root: Root, path: String) : optional (file: File, digest: String)
  Uses an exact Root identity and canonical Path. An unknown or stale Root, a
  noncanonical Path, or an absent File yields no row.

_files () : many (file: File, root: Root, path: String)
  Returns every File, grouping rows by the order Roots were opened and then by
  ascending UTF-8 byte order of Path within each Root.

_under (root: Root, prefix: String) : many (file: File, path: String, digest: String)
  Treats the prefix as a directory boundary, not an arbitrary text prefix.
  Unknown Roots and noncanonical prefixes yield no rows. Descendants are in
  ascending UTF-8 byte order of complete Path.

_resolve (file: File, address: String) : optional (target: File, path: String)
  Resolves a URI reference relative to the source File's directory without
  crossing Roots, and returns a row only for `found`. Empty, query-only, and
  fragment-only references name the source File; query and fragment suffixes on
  other references do not affect the file path. Percent escapes decode as
  UTF-8; malformed encodings and encoded separators are invalid. `.` and `..`
  are normalized, with traversal above the Root classified as outside. A
  leading `/`, `//`, or URI scheme is nonlocal. A trailing `/`, or a reference
  ending at `.` or `..`, is invalid because it does not name a File.

_resolution (file: File, address: String) : one (status: ResolutionStatus)
  Applies the same resolution rules and reports `found`, `missing`, `outside`,
  `nonlocal`, or `invalid`. An unknown or stale source File reports
  `unknown-file`.
```
