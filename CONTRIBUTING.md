# Contributing to Syncpress

This page covers changes to the Syncpress repository. The
[documentation site](https://mit-sdg.github.io/syncpress/) covers installation,
site authoring, and operation.

## Prerequisites

Repository scripts require Bun 1.3.14. The built package supports Node.js 24.

## Verify a change

Install dependencies, regenerate derived artifacts when a concept or composition
changes, then run the repository checks:

```sh
bun install
bun run generate
bun run check
bun run principle
bun test
```

`generate` writes `generated/syncpress.md` and `generated/wire.ts` from
`generated.config.ts`. Do not edit either generated file directly. `check`
compares declared contracts with implementations, verifies generated artifacts,
runs application diagnostics, and typechecks the repository. `principle` runs
concept-level Principle tests; `test` runs the complete Bun test suite.

## Benchmark asset-heavy builds

After installing dependencies, build the package and point the opt-in benchmark
at an existing site:

```sh
bun run build
bun tests/benchmarks/assets.ts /path/to/site
```

The benchmark runs three fresh Node processes: an empty-cache build, an
unchanged rebuild, and a build with the warm cache but no output directory. It
reports elapsed time and verifies every output path and SHA-256 digest agrees.
Output and cache files live in a temporary directory that is removed afterward;
the site's own output and user cache are untouched. Encoding an empty cache can
take substantially longer than a warm build, so compare both measurements.

## Change boundaries

Add behavior at the concept that owns its invariant. Update that concept's
specification and implementation, register the concept when necessary, and
connect the behavior from `src/compositions/`. Update the relevant design in
[`design/compositions/`](design/compositions/) when that connection changes.
Regenerate artifacts before reviewing the resulting diff. Concept specifications follow the
[Syncpress concept specification format](src/concepts/specification.md).

This includes work against the host. The filesystem, the network, the process,
and the clock are reached only from the concept that owns that interaction, and
`tests/architecture.test.ts` enforces it. `src/syncpress.ts` only exports the public
facade, `src/cli.ts` only starts the executable session, and composition may use
pure host projections such as `node:path` but no filesystem, network, process,
stream, signal, console, or timer effect. Those effects belong to concepts.

Host APIs alone do not determine concept boundaries. Keep effects together when
one purpose, principle, invariant, or lifecycle requires them; use registered
pure computations for application naming policy; and do not split one operation
into concepts that only forward paths or bytes through reactions.

Package-facing normalization is in `src/compositions/api.ts`.
`src/compositions/sessions.ts` declares controller endpoints, while
`src/compositions/session-hosts.ts` coordinates public watch, preview, and CLI
calls through those endpoints. Keep the public declaration in `types/index.d.ts`
in step with the package-facing values. Neither adapter reaches the host directly.

## Trace an application flow

Start with the contract under `design/compositions/`. Configuration validates and distributes policy; Sources stages and indexes input; Rendering and Assets turn it into output claims; Deployment adds generated output; Build owns the wave gates, installation, and endpoint answers; Sessions connects watch, preview, and command requests to those batches.

For example, follow `LoadSettingsFile` from `design/compositions/Build.md` to `src/compositions/build.ts`. In `generated/syncpress.md`, look up `fullSite.build.LoadSettingsFile` to see its expanded trigger and conditions. Read `design/concepts/Filing.md` for the contract of the action it asks. The source and design explain intent; the read-back shows assembly structure.

`generated/syncpress.md` is a static design read-back, not an execution log, and it may be stale while source changes are in progress. Run `bunx sync-engine artifacts spec --config generated.config.ts` to render the current design to standard output without writing artifacts. Run `bun run generate` before reviewing the generated diff and `bun run check` to verify source and artifacts agree.

The installed engine documentation describes the construction and semantics used here:

- `node_modules/@mit-sdg/sync-engine/docs/user/overview.md`
- `node_modules/@mit-sdg/sync-engine/docs/user/reference/semantics.md`
- `node_modules/@mit-sdg/sync-engine/docs/user/guide/read-construction.md`

Remember the application boundary while tracing. Build and inspection applications are fresh, strict, and single-use. Watching, Serving, and command applications are retained controllers; each build they coordinate still gets a fresh batch application.

The repository-only `bun run site ...` command runs `src/cli.ts` directly. For
example, `bun run site build ./example` builds the documentation fixture.

The example site is an output fixture. Changes to its authored content normally
change `tests/golden/example-site.json`; update that file only after reviewing
the built output.
