# Changelog

This file records user-visible changes to Syncpress. Entries for internal
refactoring appear when documented behavior changes.

## [Unreleased]

## [0.6.0] — 2026-12-04

### Changed

- Run on the stable `@mit-sdg/sync-engine` 1.2.0 release instead of 1.0.0-beta.16.
- **Breaking:** Redesign publication around per-page output attempts, a sealed
  site manifest, and a separate installation result.
- Require `site.yaml`, source roots, and the selected destination to be pairwise
  disjoint. Report `OUTSIDE_PROJECT` for escaping configured places and
  `OVERLAPPING_LOCATIONS` for overlap; explicit destinations may still be outside
  the project. Separate empty argument errors (`INVALID_DIRECTORY`,
  `INVALID_DESTINATION`, `INVALID_TARGET`) from malformed endpoint inputs
  (`INVALID_INPUT`).
- Report YAML and domain policy errors at their specific locations instead of
  grouping them under `INVALID_CONFIGURATION`. Report `ADDRESS_TAKEN` instead of
  `ROUTE_COLLISION` and preserve specific conversion, reference, and image errors.
  Reject unknown keys in structured policy sections while keeping author data open.
- Reject `date` values of `now` and `today` and computed Liquid filter selectors
  with `UNSUPPORTED_TEMPLATE`.
- Report `INSTALLATION_FAILED` with the underlying cause. Refuse stale destination
  snapshots with `SNAPSHOT_MISMATCH` rather than overwriting newer output.
- Return typed policy sections, including `markdown.headingIds`, in `BuildResult`.
  Read `policy.deploy.redirects` by source route and `policy.deploy.pagination`
  by series name instead of iterating record arrays. Inspection exposes output
  claim identities and render attempts; it reports observed inputs, not stale reasons.
- Pin the initial destination in watch and dev sessions, ignoring it and sibling
  installation directories. Continue watching after rebuild failures and reload
  preview only after successful installation and publication.
- Normalize `deploy.feed: false` to omission. Check feed cards individually and
  locate failures at the feed setting. Canonicalize index feed URLs and use a fixed
  timestamp for an empty feed.

### Fixed

- Abort only the affected page's attempt when it fails, so unrelated work can
  finish and independent errors can be reported together without publishing.
- Bracket IPv6 hosts in development URLs.

### Security

- Restrict development serving to loopback hosts. Normalize `localhost` to
  `127.0.0.1`; reject off-host bind addresses with `NON_LOOPBACK_HOST`.
- Apply normal HTML output escaping to Liquid `echo`, including inside `liquid`
  blocks.

## [0.5.1] — 2026-09-17

### Fixed

- Stop expanding image and download bytes into occurrence-log fields during
  builds, reducing build time and memory use for asset-heavy sites.
- Reuse verified image renditions across builds and development-server restarts
  through a disposable, content-addressed disk cache. Source, width, format,
  recipe, and codec changes invalidate reuse; corrupt or unavailable caches
  fall back to generation. Generated site bytes and image quality are unchanged.
- Validate image pixels without computing unused channel and entropy statistics.
- Encode independent image renditions in a bounded worker pool, reducing
  parallelism for large or animated sources while preserving exact output bytes.

## [0.5.0] — 2026-09-11

### Added

- Markdown headings now receive unique GitHub-style IDs by default. Set
  `markdown.headingIds` to `false` to disable generated heading IDs.

## [0.4.0] — 2026-09-07

### Fixed

- Shared Liquid failures are now aggregated without late-answer warning logs. Diagnostics
  name the failing template or content source and include the missing context variable.

## [0.3.1] — 2026-09-04

### Changed

- Missing content-relative references and references to unpublished documents now
  warn instead of blocking publication. Site-absolute references are checked after
  all routes and output files are known and warn once per unproduced target;
  external and fragment-only references remain unchecked.

## [0.3.0] — 2026-09-04

### Changed

- Upgraded sync-engine from beta 6 to beta 16 and migrated Syncpress's concept
  specifications and application design to the current version-1 format.
- Content-relative assets and raster fallbacks now retain their content-root-relative
  output paths instead of being flattened beside each page. Distinct assets may
  therefore share a filename, and multiple pages share one emitted copy.
- Template names now retain their complete templates-root-relative paths. The
  `includes/` directory is no longer special; existing render calls must include
  that path explicitly, such as `{% render "includes/header.html" %}`.

## [0.2.1] — 2026-08-13

### Fixed

- Allow `build --watch` and `dev --port` options to appear after site and
  destination operands.

## [0.2.0] — 2026-08-06

### Changed

- Upgraded to sync engine beta 5 and moved phase progression from the host loop
  into deferred reactions at causal-flow settlement frontiers.
- Moved every remaining host interaction into a semantic concept. Filing now
  replaces complete host-backed trees atomically; Locating observes a run's path
  plan; Watching owns change observation and failure; Serving owns preview
  publication and HTTP safety; generic Commanding owns command-line invocation,
  streams, and exit status; Holding owns process stop holds; and Emitting
  serializes destination reconciliation. Syncpress grammar, report wording,
  build sequencing, and package sessions remain application composition.
- `syncpress dev` now names the site directory as it was written on the command
  line rather than as an absolute path.
- Report project problems as build diagnostics. A missing site directory, an
  unreadable configuration, a source directory that escapes the site through a
  symbolic link, and an output directory that overlaps a source are now reported
  with every other diagnostic instead of ending the run early, and they still
  leave the previous output destination unchanged.
- Renamed concepts and actions to describe their responsibilities and effects
  directly. Notable concept names are now `Holding`, `DependencyTracking`,
  `DeliveryArbitration`, `DocumentParsing`, and `RenderTracking`.

### Added

- `BuildResult.outputDirectory`: the directory a build published into, with
  symbolic links resolved. `watchSite` already passed the same value to
  `onBuild`.

### Documentation

- Reorganized the README and documentation site around installation, authoring,
  commands, the programmatic API, and release maintenance.
- Redesigned and optimized the example documentation site.
- Added an implementation note explaining where the sync-engine architecture
  helps and what it costs.

## [0.1.0] — 2026-07-31

Initial npm release of `@mit-sdg/syncpress`.

### Added

- Static site generation from Markdown, HTML, Liquid templates, and local files.
- The `syncpress build`, `build --watch`, `dev`, and `inspect` commands.
- The `buildSite`, `inspectSite`, `watchSite`, `serveSite`, and `runCli`
  programmatic interfaces with TypeScript declarations.
- YAML configuration for defaults, content routes, collections, conversion,
  templates, images, and deployment output.
- Front matter, named Liquid partials through literal `render` tags, Markdown
  conversion, collection excerpts, local-reference rewriting, public-file
  copying, and responsive raster images.
- Deployment controls for `.nojekyll` and required not-found pages, plus
  generated sitemaps, Atom feeds, redirects, and collection pagination.
- Build diagnostics and output reconciliation that preserve the preceding
  destination when a build fails before reconciliation.
- ESM packaging for Node.js `>=24 <25` and Bun `>=1.3.14 <1.4`.

[Unreleased]: https://github.com/mit-sdg/syncpress/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/mit-sdg/syncpress/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/mit-sdg/syncpress/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/mit-sdg/syncpress/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mit-sdg/syncpress/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/mit-sdg/syncpress/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/mit-sdg/syncpress/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/mit-sdg/syncpress/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/mit-sdg/syncpress/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mit-sdg/syncpress/tree/v0.1.0
