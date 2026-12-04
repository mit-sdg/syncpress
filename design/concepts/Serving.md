# Serving

## Purpose

Answer host requests from one directory of already-published files, never
revealing anything outside it, and tell connected readers when to look again.

## Principle

Ada opens a server on a loopback address and port 0; it reports the port the
host actually gave it. Until she points it at a directory it tells every reader
the site is unavailable. She points it at a published output directory, and a
request for `/` answers that directory's `index.html` with a small script that
listens for reload notices. A request for a missing path answers not found. A
request that climbs out of the directory, or reaches a symbolic link, answers
forbidden without reading the file. After a rebuild she publishes the
reconciled directory, and every listening reader is told to reload. Closing the
server ends the listeners and stops answering.

## Types

```types
opaque State
  One of `"open"`, `"closing"`, `"failed"`, or `"closed"`.
```

## State

```state
a set of Servers with
  a host String
  a port Number
  a state State
  an optional directory String
  a set of Readers

a set of Readers

Rule: request-paths: Without a published directory, every request is unavailable. Otherwise the raw path is separated from its query and decoded once without WHATWG dot normalization. Malformed encoding is a bad request. A backslash, .. segment, named symbolic-link component, or resolved path outside the directory is forbidden. A directory names its index.html; an absent, unreadable, or non-regular final entry, including a symbolic fallback index, is not found.
Rule: served-files: Serving reads files at request time and retains no copy. HTML receives a no-cache reload script before its closing body tag or at the end; other files receive the media type implied by their extension, or generic bytes.
Rule: reload-readers on serveDirectory, close: The reload endpoint retains one Reader per open event stream. Every successful serveDirectory, including an unchanged directory, tells each current Reader once. Closure or listener failure ends all Readers; an unexpected listener failure also makes the Server failed.
Rule: path-and-port: A served directory path is a nonempty native host path supplied as well-formed text; a port is a safe integer from 0 through 65535 inclusive.
```

## Actions

```actions
open(host: String, port: Number) : returns (server: Server, host: String, port: Number)
  where host is not well-formed, non-empty text, or port is not an integer between 0 and 65535
  then
    refuses INVALID_SERVER "A server needs a host and a port between 0 and 65535."
  where the host refuses the address
  then
    refuses ADDRESS_UNAVAILABLE "This address could not be listened on."
  where true
  then
    add an open server with no directory and no readers
    returns server, host, port

serveDirectory(server: Server, directory: String) : returns (server: Server, directory: String, readers: Number)
  where server is unknown or not open
  then
    refuses SERVER_NOT_OPEN "There is no such open server."
  where directory is not well-formed, non-empty text
  then
    refuses INVALID_PUBLICATION "A publication needs a well-formed, non-empty directory path."
  where directory is missing, symbolic, not a directory, or cannot be resolved
  then
    refuses PUBLICATION_UNAVAILABLE "This published directory could not be served."
  where true
  then
    atomically replace the current canonical directory, tell every reader to look again, and return it with how many were told
    returns server, directory, readers

close(server: Server) : returns (server: Server)
  where server is unknown
  then
    refuses SERVER_NOT_FOUND "There is no such server."
  where host closure fails
  then
    end every Reader, stop answering, and make the Server failed
    refuses SERVER_CLOSE_FAILED "This server could not be closed."
  where true
  then
    end every reader, stop answering, and make the server closed
    returns server
```

## Queries

```queries
_server (server: Server) : optional (host: String, port: Number, state: State, directory: String | null)
  Returns a row for every Server ever opened, including a closed Server. The
  directory is null until one is set.

_readers (server: Server) : one (readers: Number)
  Reports the current number of open reload listeners. The count is zero for an
  unknown or closed Server.
```
