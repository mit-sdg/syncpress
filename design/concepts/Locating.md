# Locating

## Purpose

Record which host locations a run wants and observe their resolution-time
containment and overlap under one base, so composition can reject an unsafe
location plan before asking another owner to use it.

## Principle

Ada records that the base should be `/srv/site` and that output should go to
`build`. Grounding the recorded base succeeds because it is a real directory.
She admits `content` under the name `content` and gets an absolute location
inside the base. She admits `../elsewhere` and gets a location that reports
itself outside. She admits `linked/content`, where `linked` is a symbolic link
to another disk; it looks contained but reports that it does not stay inside
once links are resolved. She admits `build` before it exists and still gets a
stable answer, and its location does not overlap `content`. Admitting a name
again replaces what that name locates. Grounding another base forgets every
location admitted under the previous one.

## Types

```types
opaque Status
  One of `"grounded"`, `"admitted"`, or `"problem"`.

Code is LOCATION_MISSING or LOCATION_NOT_DIRECTORY or LOCATION_UNRESOLVABLE
  A stable problem code reported when a host base or location cannot be grounded or resolved.
```

## State

```state
a set of Requests with
  a name String
  a path String

a set of Bases with
  a path String
  a real String

a set of Places with
  a name String
  a path String
  a real String
  a contained Flag
  a resolved Flag

Rule: host-observations on establishBase, inspectLocation: Paths and containment flags describe the host when the action runs. They are not capabilities or locks and may become stale immediately. inspectLocation may observe a missing trailing location; establishBase requires a present directory.
Rule: stable-place-identity on establishBase, inspectLocation: Each Name determines one Place identity. Replacing a Place, grounding another Base, and later admitting the Name preserve that identity.
Rule: names-and-paths: A location name is an opaque, nonempty well-formed Unicode string chosen by the caller; a requested or input location path (including a `Request`'s retained `path` and action input `path` arguments) is nonempty well-formed Unicode text that need not be absolute, whereas observed `Base` and `Place` `path` and `real` values (and returned observed `path` and `real` outputs) are absolute native host paths represented as well-formed text, where `path` preserves the observed absolute spelling and `real` replaces each resolved symbolic link with its target (appending remaining literal segments to the real path of the nearest existing ancestor for a missing location).
```

## Actions

```actions
recordRequest(name: String, path: String) : returns (name: String, path: String)
  where name or path is not well-formed, non-empty text
  then
    refuses INVALID_LOCATION "A location must be well-formed, non-empty text."
  where true
  then
    record path under name, replacing any earlier request with that name
    returns name, path

establishBase(path: String) : returns (status: Status, path?: String, real?: String, code?: Code, detail?: String)
  where path is not well-formed, non-empty text
  then
    refuses INVALID_LOCATION "A location must be well-formed, non-empty text."
  where the location is missing
  then
    produce status problem, code LOCATION_MISSING, and "This required directory is missing."
    returns status, path, real, code, detail
  where the location is a symbolic link or not a directory
  then
    produce status problem, code LOCATION_NOT_DIRECTORY, and "This required location must be a directory that is not a symbolic link."
    returns status, path, real, code, detail
  where the location cannot be inspected or resolved
  then
    produce status problem, code LOCATION_UNRESOLVABLE, and "This location could not be resolved."
    returns status, path, real, code, detail
  where the base is already this exact absolute path
  then
    keep the base and every admitted place, and return status grounded with its paths
    returns status, path, real, code, detail
  where the base is new or different
  then
    make path absolute against the process working directory
    replace the Base, discard every admitted Place, and return status grounded with its paths
    returns status, path, real, code, detail

inspectLocation(name: String, path: String) : returns (status: Status, place?: Place, path?: String, real?: String, contained?: Flag, resolved?: Flag, code?: Code, detail?: String)
  where no base is grounded
  then
    refuses NOT_GROUNDED "No base directory has been grounded."
  where name or path is not well-formed, non-empty text
  then
    refuses INVALID_LOCATION "A location must be well-formed, non-empty text."
  where some place has this name and exactly this path
  then
    produce status admitted with that place unchanged
    returns status, place, path, real, contained, resolved, code, detail
  where the location cannot be resolved
  then
    produce status problem, code LOCATION_UNRESOLVABLE, and "This location could not be resolved."
    returns status, place, path, real, contained, resolved, code, detail
  where true
  then
    make path absolute against the Base and resolve its existing portion
    set contained from absolute-path containment and resolved from real-path containment
    replace any Place with this Name and return status admitted with both flags
    returns status, place, path, real, contained, resolved, code, detail
```

## Queries

```queries
_requested (name: String) : optional (path: String)
  Uses the exact caller-supplied Name and returns no row when no Request has that
  Name. Returned path text is a value, not a live filesystem handle; queries do
  not reinspect or re-resolve the host. No Locating query returns multiple rows,
  so query ordering is not observable.

_base () : optional (path: String, real: String)
  Returns no row before a Base is grounded and otherwise reports the retained
  observation from the most recent successful grounding.

_place (place: Place) : optional (name: String, path: String, real: String, contained: Flag, resolved: Flag)
  Uses exact Place identity and returns no row for an unknown Place.

_named (name: String) : optional (place: Place)
  Uses the exact caller-supplied Name and returns no row when no Place has that
  Name.

_overlapping (place: Place, other: Place) : one (overlapping: Flag)
  Compares retained real paths and returns true when either location is at or
  below the other. An unknown Place yields false because it occupies no
  location.
```
