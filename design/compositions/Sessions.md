# Sessions

Sessions owns the boundary endpoints for project watching (`/watch/*`), local
development serving (`/serve/*`), and command-line process interaction
(`/cli/*`), together with loopback enforcement for `OpenSiteServer`, the
Syncpress CLI grammar and dispatch contract, fixed-destination watch exclusions,
startup/teardown lifecycles, and publish-versus-live-reload error semantics. All
session and CLI endpoints are invoked by local host adapters (`watchSite`,
`serveSite`, `runCli`; no network authentication applies), and endpoint or
concept-level refusals reject directly at the boundary.

## Watching, startup, and fixed session destination

Host session adapters (`watchSite`, `serveSite`) pin one canonical output
directory `D` for the lifetime of the session so fixed watcher exclusions never
diverge from rebuild targets:

- [OpenSiteWatch](reaction:fullSite.sessions.OpenSiteWatch) derives the
  Installing sibling transaction prefix for `D` via
  [transaction prefix](computation:publicationTransactionPrefix) and opens
  `Watching.open` excluding both `D` and that prefix before any rebuild writes
  to `D` (refusals `INVALID_WATCH`, `DIRECTORY_MISSING`,
  `DIRECTORY_UNSUPPORTED`, or `DIRECTORY_UNOBSERVABLE` reject directly). Every
  subsequent rebuild in the session targets `D` directly (a session restart
  adopts an edited `paths.output`, while every rebuild still re-checks
  `Locating` overlap between `D` and any edited source roots).
- [AttendSiteWatch](reaction:fullSite.sessions.AttendSiteWatch) awaits settled
  bursts via `Watching.waitForChange` (refusing `WATCH_NOT_FOUND`,
  `INVALID_WATCH`, or `WATCH_FAILED` directly).
- [CloseSiteWatch](reaction:fullSite.sessions.CloseSiteWatch) stops observation
  and releases pending attendance via `Watching.close`.

```endpoints
fullSite.sessions.OpenSiteWatch at /watch/open
fullSite.sessions.AttendSiteWatch at /watch/attend
fullSite.sessions.CloseSiteWatch at /watch/close
```

`watchSite(directory, destination?, { onBuild?, onError? })` startup,
attendance, and shared rebuild/watcher error contract (applying identically to
standalone `watchSite` and to `serveSite`'s underlying watch session):
1. **Initial startup:** Runs an initial fresh `/site/build` (`directory`,
   optional `destination`). If that initial build fails (any domain or gate error,
   or an install failure answered as `INSTALLATION_FAILED`), `watchSite` rejects directly without
   invoking `onBuild` or opening a watch (leaving no watch handle open).
2. **Pinning and watch open:** Pins `D = initial.outputDirectory`, invokes
   `onBuild?.(initial, D)`, and calls `/watch/open` excluding `D` and
   `publicationTransactionPrefix(D)`. If `/watch/open` refuses, `watchSite`
   rejects (`D` remains installed on disk; no watch exists to close).
3. **Resolution and attendance:** Only after both the initial build and
   `/watch/open` succeed does `watchSite` resolve with `SiteWatcher { close() }`
   and begin its background `/watch/attend` loop. On each settled change burst
   (`changed: true`), the loop runs a fresh `/site/build` targeting pinned `D`.
   On successful install it invokes `onBuild?.(result, D)` and continues
   attending.
4. **Pre-install rebuild failure (both `watchSite` and `serveSite`):** When a
   rebuild fails before `Installing.install`, prior reconciled output at `D`
   stays untouched, `onBuild` (and in `serveSite`, `/serve/publish`) is skipped,
   `onError` (or CLI stderr) reports the failure, and watch attendance continues
   for later edits.
5. **Install failure during swap (`INSTALLATION_FAILED`, both `watchSite` and
   `serveSite`):** When `Installing.install` reports a `failed` status during the sibling
   swap, and the build answers `INSTALLATION_FAILED` with that failure's code,
   `Installing` attempts to restore the prior tree without promising durability
   across arbitrary OS or process failure (so `D` may be restored, absent, or
   held in the sibling transaction directory). `onBuild` (and in `serveSite`,
   `/serve/publish`) is skipped, `onError` (or CLI stderr) reports the failure,
   and watch attendance continues so a later edit or corrected host condition
   can reproduce `D` deterministically on a fresh `/site/build`.
6. **Host watcher failure (`WATCH_FAILED`, both `watchSite` and `serveSite`):**
   `onError` (or CLI stderr) reports the failure and watch attendance terminates
   (no further rebuilds run; callers may still invoke `close()`).
7. **Shutdown:** `SiteWatcher.close()` calls `/watch/close` and awaits
   completion of the attendance loop.

## Development serving, loopback enforcement, and publish-versus-reload

`Serving` is used strictly for local loopback development (accepted
parallel-router dev exception; never for production hosting). Loopback
restriction is enforced at the `/serve/open` boundary (keeping `Serving.md`
reused-unchanged):

- [OpenSiteServer](reaction:fullSite.sessions.OpenSiteServer) enforces
  loopback binding before invoking `Serving.open`: it validates `host` via
  [loopback host admission](computation:isLoopbackHost) (accepting only
  `"localhost"` ASCII case-insensitive, canonical IPv4 loopback literals
  `127.0.0.0/8`, or canonical IPv6 loopback literal `::1`), refusing
  `NON_LOOPBACK_HOST` directly at `/serve/open` for any non-loopback address
  (`0.0.0.0`, `::`, LAN/public IPs, or other hostnames) without binding a
  socket. For every admitted host, it normalizes the bind target via
  [loopback host normalization](computation:normalizeLoopbackHost) (mapping
  `"localhost"` deterministically to `"127.0.0.1"` while keeping canonical
  `127.0.0.0/8` and `::1` literals verbatim) and passes only that verified
  numeric loopback literal to `Serving.open` (so OS name resolution can never
  redirect a bind off-host; `Serving.open` refusals `INVALID_SERVER` or
  `ADDRESS_UNAVAILABLE` still reject directly).
- [PublishSiteOutput](reaction:fullSite.sessions.PublishSiteOutput) points the
  server at reconciled `D` and notifies connected SSE live-reload readers via
  `Serving.serveDirectory` (refusing `SERVER_NOT_OPEN`, `INVALID_PUBLICATION`,
  or `PUBLICATION_UNAVAILABLE` directly).
- [CloseSiteServer](reaction:fullSite.sessions.CloseSiteServer) stops serving
  and closes all SSE readers via `Serving.close`.

```endpoints
fullSite.sessions.OpenSiteServer at /serve/open
fullSite.sessions.PublishSiteOutput at /serve/publish
fullSite.sessions.CloseSiteServer at /serve/close
```

`serveSite(directory, destination?, { host?, port?, onError? })` startup,
partial-failure cleanup, and post-install publish semantics (inheriting all
shared pre-install, `INSTALLATION_FAILED`, and `WATCH_FAILED` rebuild/watcher
branches from `watchSite` above):
1. **Startup and partial-startup cleanup:** Calls `/serve/open` (`host`
   defaulting to `"127.0.0.1"`, `port` defaulting to `3000`; `NON_LOOPBACK_HOST`
   or bind refusal rejects with no resources to clean up). Then starts
   `watchSite` to run the initial build, pin `D`, open the watcher, and perform
   the initial `/serve/publish` for `D`. If the initial build, `/watch/open`, or
   initial `/serve/publish` fails, `serveSite` tears down every already-opened
   resource (closing the watcher if opened and closing the server via
   `/serve/close`) before rejecting. Only after `/serve/open`, initial build,
   `/watch/open`, and initial `/serve/publish` all succeed does `serveSite`
   resolve with `DevelopmentServer { host, port, close() }`.
2. **Published on disk, but `/serve/publish` refuses ("published, not served or
   announced"):** When `Installing.install` succeeds at `D` and the subsequent
   `/serve/publish` refuses, reconciled files at `D` are retained (never rolled
   back) and `onError` (or CLI stderr) reports the failure. If `Serving` refused
   `SERVER_NOT_OPEN` (closed or failed listener), attendance stops so the caller
   can invoke `close()`; if `Serving` refused transiently
   (`PUBLICATION_UNAVAILABLE`), attendance continues so a subsequent edit
   retries publishing and announcing.
3. **Operational limits and teardown:** During `Installing.install`'s two-rename
   swap, concurrent HTTP requests to `Serving` may briefly observe a missing
   path; direct HTTP reads immediately after swap observe new files before SSE
   reload notices arrive; bursts during an active rebuild collapse into one
   pending burst in `Watching`; and live reload is best-effort rather than
   exactly-once. `DevelopmentServer.close()` settles both `watcher.close()` and
   `/serve/close` (propagating or aggregating any close failures), and
   `/cli/hold` triggers the same teardown on `SIGINT`/`SIGTERM`.

## Command-line interaction and dispatch contract

`Commanding` owns argument capture, output/error streams, and exit status;
`Holding` independently owns `SIGINT`/`SIGTERM` stop-signal waits:

- [InterpretCommandLine](reaction:fullSite.sessions.InterpretCommandLine)
  captures arguments via `Commanding.captureArguments` and checks
  [SyncpressCommand](view:fullSite.sessions.SyncpressCommand) using
  [command validation](computation:syncpressCommandValid),
  [command name](computation:syncpressCommandName),
  [command operands](computation:syncpressCommandOperands), and
  [command port](computation:syncpressCommandPort) (extracting the parsed
  `--port PORT` integer `1..65535`, defaulting to `3000`, for `develop`),
  answering with the captured words or refusing `INVALID_USAGE` (or
  `INVALID_ARGUMENTS` / `INVOCATION_CAPTURED`).
- [AnnounceUsage](reaction:fullSite.sessions.AnnounceUsage) writes
  [usage text](computation:syncpressUsage) to `"output"` via
  `Commanding.writeLine`.
- [AnnounceMisuse](reaction:fullSite.sessions.AnnounceMisuse) writes
  [misuse text](computation:syncpressMisuse) to `"error"` via
  `Commanding.writeLine`.
- [WriteCommandLine](reaction:fullSite.sessions.WriteCommandLine) writes one
  operator line to the chosen stream via `Commanding.writeLine`.
- [HoldUntilStopped](reaction:fullSite.sessions.HoldUntilStopped) awaits a
  process stop signal via `Holding.awaitStop` without leaking listeners.
- [SetCommandLineExit](reaction:fullSite.sessions.SetCommandLineExit) records
  the terminal exit status via `Commanding.setExitStatus`.

```endpoints
fullSite.sessions.InterpretCommandLine at /cli/interpret
fullSite.sessions.AnnounceUsage at /cli/usage
fullSite.sessions.AnnounceMisuse at /cli/misuse
fullSite.sessions.WriteCommandLine at /cli/write
fullSite.sessions.HoldUntilStopped at /cli/hold
fullSite.sessions.SetCommandLineExit at /cli/exit
```

CLI dispatch outcomes (`runCli` / `runExecutable`):
- **`INVALID_USAGE`:** invokes `/cli/misuse` (writes misuse text to `"error"`)
  and rejects (executable sets exit `1` via `/cli/exit`).
- **`help`** (`[]`, `help`, `-h`, `--help`): invokes `/cli/usage` and resolves
  (exit `0`).
- **`build`** (`build [dir] [out]`): runs `buildSite(dir, out)`; on success
  writes any warnings to `"error"` and build summary to `"output"` via
  `/cli/write` and resolves (exit `0`); on failure writes the error to `"error"`
  and rejects (exit `1`).
- **`watch`** (`build --watch [dir] [out]`): starts `watchSite(dir, out)`
  (writing each build's warnings/errors to `"error"` and summary to `"output"`),
  awaits `/cli/hold`, closes the watcher in `finally`, and resolves (exit `0`)
  on clean stop (or writes the error to `"error"` and exits `1` if initial
  startup fails).
- **`develop`** (`dev [--port PORT] [dir] [out]`): starts
  `serveSite(dir, out, { port })` using the parsed `syncpressCommandPort`,
  announces the listening URL to `"output"` via `/cli/write`, awaits
  `/cli/hold`, closes server and watcher in `finally`, and resolves (exit `0`)
  on clean stop (or writes the error to `"error"` and exits `1` if initial
  startup fails).
- **`inspect`** (`inspect <target> [dir]`): runs `inspectSite(dir, target)`; on
  success writes JSON inspection to `"output"` via `/cli/write` and resolves
  (exit `0`); on failure (`INSPECTION_TARGET_NOT_FOUND` or build error) writes
  the error to `"error"` and rejects (exit `1`).

```computations
isLoopbackHost(host: String) : Flag
  Reports whether `host` is a well-formed local loopback literal: `"localhost"` (ASCII case-insensitive), canonical IPv4 `127.0.0.0/8`, or canonical IPv6 `::1`.

normalizeLoopbackHost(host: String) : String
  Normalizes an admitted loopback host for binding: maps `"localhost"` (any ASCII case) to `"127.0.0.1"` and returns canonical IPv4 `127.0.0.0/8` or IPv6 `::1` literals unchanged.

syncpressCommandValid(words: Commanding.Arguments) : Flag
  Reports whether captured CLI words match `[]`/`help`/`-h`/`--help`, `build [--watch] [dir] [out]`, `dev [--port PORT] [dir] [out]` (with `PORT` an integer `1..65535`), or `inspect <target> [dir]`.

syncpressCommandName(words: Commanding.Arguments) : String
  Extracts the normalized command name (`help`, `build`, `watch`, `develop`, or `inspect`) from valid CLI words.

syncpressCommandOperands(words: Commanding.Arguments) : Commanding.Arguments
  Extracts the normalized dispatch arguments for a valid Syncpress command (`[]` for `help`; `[dir]` or `[dir, out]` for `build`/`watch`; `[dir, portText]` or `[dir, portText, out]` for `develop` carrying the parsed `--port` option; `[target, dir]` for `inspect`).

syncpressCommandPort(words: Commanding.Arguments) : Number
  Extracts the parsed integer `--port` option (`1..65535`, default `3000`) for a valid `develop` command, or `0` for non-`develop` commands.

syncpressUsage() : String
  Returns the canonical Syncpress CLI usage summary text.

syncpressMisuse() : String
  Returns the canonical Syncpress CLI invalid-usage message text.
```
