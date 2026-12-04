---
title: Programmatic API
description: Package-root functions for building, inspecting, watching, and serving a Syncpress site.
group: guide
order: 8
topics: [reference, commands, site-building]
---

The public package root exposes the same operations the `syncpress` executable
uses. Import these functions from `@mit-sdg/syncpress`.

The package is ESM-only. Import it from an ES module; CommonJS `require()` is
not supported.

```ts
import { buildSite } from "@mit-sdg/syncpress";

const result = await buildSite("./site");
console.log(`${result.written} files written`);
```

`buildSite` and `inspectSite` each create and discard a fresh strict batch application. `watchSite` and `serveSite` retain controller applications until `close()`, but the initial build and every rebuild still use fresh batch applications. Applications and gateway handles are internal and are not part of the public API.

## Errors

All functions are asynchronous. The public functions reject with errors for invalid input, invalid configuration, failed builds or inspection, and operational failures. The package does not expose a structured endpoint error object or promise stable error messages. A build or inspection rejection can include a diagnostic summary; a successful build returns warnings in `BuildResult.diagnostics`.

The internal build and inspection endpoints distinguish missing required fields or non-text values (`INVALID_INPUT`) from empty text (`INVALID_DIRECTORY`, `INVALID_DESTINATION`, or `INVALID_TARGET`). The public API supplies `"."` when `buildSite` omits the project directory. Do not pass an empty string to request a default. A failed installation reports `INSTALLATION_FAILED` with a diagnostic for the underlying cause; see [installation and recovery](./operations.md#build).

## `buildSite`

```ts
function buildSite(
  projectDirectory?: string,
  destination?: string,
): Promise<BuildResult>;
```

`projectDirectory` defaults to the current directory. An omitted `destination`
uses `paths.output` from `site.yaml`, or `dist` when that setting is absent. A
relative destination is resolved from the project directory.

`buildSite` stages the complete project, runs a strict build, and reconciles the
output only after the build reaches a clean terminal state. The result contains
route-claim and input counts; written, replaced, retained, and removed file
counts; the normalized site policy; the resolved directory it published into; and diagnostics. The `pages` field counts all route
claims: authored pages, redirects, and generated pagination routes.
The fresh batch application is not reused for a later build.

### `BuildResult.policy`

| Field | Returned value |
| --- | --- |
| `site` | Author data plus canonical `basePath` and optional normalized `origin`. |
| `paths` | All five portable settings: `content`, `templates`, `public`, `assets`, and `output`. `paths.output` is the configured setting, not necessarily the actual `outputDirectory`. |
| `defaults` | Ordered records of `index`, `match`, and author-defined `values`. |
| `collections` | Records of `name`, `match`, `direction`, `sort`, and `condition`; absent sort or condition is `null`. |
| `markdown` | Validated `extensions`, `raw`, `headingIds`, and `excerptSeparator`. |
| `images` | Normalized `widths` and `formats`, using `jpeg` rather than the `jpg` alias. |
| `deploy` | Boolean switches, optional `feed`, `redirects` keyed by source route, and `pagination` keyed by series name. Omitted or disabled feeds have no `feed` key. |

The deployment mappings replace the earlier arrays of records. Use `Object.entries(policy.deploy.redirects)` for source-target pairs and `Object.entries(policy.deploy.pagination)` for named series.

## `inspectSite`

```ts
function inspectSite(
  projectDirectory: string,
  target: string,
): Promise<InspectionResult>;
```

`target` is a canonical route beginning with `/` or a content-root-relative
page path. Inspection builds an isolated application model and returns source,
route, template, data provenance, collection membership, observed input, output,
route claim, and diagnostic data for the target. `rendering`, when present,
identifies the latest render attempt; `renderings` describes the body conversions.
Each `outputs` entry contains `path`, `claim`, `digest`, and `medium`. Treat
`claim` as an opaque output-claim identity, not a path or a route owner label.
Inspection does not install output or compare against previous builds for stale reasons.
The promise rejects when no routed page or content source matches `target`.

## `watchSite`

```ts
function watchSite(
  projectDirectory?: string,
  destination?: string,
  options?: {
    onBuild?: (result: BuildResult, outputDirectory: string) => void;
    onError?: (error: unknown) => void;
  },
): Promise<SiteWatcher>;
```

`watchSite` performs the initial strict build before resolving. `onBuild` receives that result and each later successful result with the resolved output directory. All rebuilds use that initial directory, even if `paths.output` changes; restart to choose a different destination. Watch mode coalesces changes and rebuilds in fresh applications.

Later failures call `onError` when supplied. A failed rebuild does not end the watch loop, but a failure of the watcher itself can end attendance. Initial startup failures reject the promise instead. Call `close()` to release the watcher.

Call `await watcher.close()` to stop watching and release the watcher. Repeated
`close()` calls have no further effect.

## `serveSite`

```ts
function serveSite(
  projectDirectory?: string,
  destination?: string,
  options?: {
    host?: string;
    port?: number;
    onError?: (error: unknown) => void;
  },
): Promise<DevelopmentServer>;
```

`serveSite` starts a loopback HTTP listener and publishes the initial successful build before resolving. It serves the watch session's pinned destination. The default host is `127.0.0.1`; the default port is `3000`. Pass `0` to request an available port. Valid hosts are IPv4 literals in `127.0.0.0/8`, `::1`, and `localhost` (normalized to `127.0.0.1`); other hosts reject with `NON_LOOPBACK_HOST` in the error message. The handle reports the actual `host` and `port`. If constructing a URL with `::1`, bracket it as in `http://[::1]:3000/`.

A failed rebuild does not trigger live reload or stop watch attendance. If installation succeeds but preview publication fails, the files remain installed and `onError` reports the preview failure. A closed or failed listener can end attendance. Call `await server.close()` to stop the watcher, close live-reload clients, and close the HTTP server.

Use this server only for local development. It serves the output root directly.
See [development mode](./operations.md#dev) for base-path behavior, request
mapping, and live reload.

## `runCli`

```ts
function runCli(args?: string[]): Promise<void>;
```

`runCli` parses the supplied argument array. When `args` is omitted, it uses
the process arguments after the executable and script names. The function
writes command output to the process standard streams and rejects on invalid
usage or command failure. The installed executable catches that rejection and
sets a nonzero process exit status; a program that calls `runCli` directly is
responsible for handling the rejection.

## Public types

The package root exports `BuildResult`, `InspectionResult`, `Diagnostic`,
`SitePolicy`, `SiteValue`, `SiteWatcher`, `DevelopmentServer`, and `FeedPolicy`. `SiteValue` describes recursive author data; the other types describe the structured results and handles from the public functions.
