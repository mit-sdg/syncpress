---
title: Commands, deployment, and diagnostics
description: Build, watch, serve, inspect, generate deployment artifacts, and interpret strict failures.
group: guide
order: 7
topics: [commands, deployment, diagnostics, site-building]
---

The command-line interface builds one local project into an ordinary static directory. Commands return a nonzero status for invalid usage and build failures.

## Commands

```text
syncpress build [site-directory] [output-directory]
syncpress build --watch [site-directory] [output-directory]
syncpress dev [--port PORT] [site-directory] [output-directory]
syncpress inspect <page-or-route> [site-directory]
```

`site-directory` defaults to the current directory. The output defaults to `paths.output`, which defaults to `dist`. An explicit output is resolved from the site directory; an absolute explicit path remains absolute.

Install `@mit-sdg/syncpress` as a development dependency and invoke
`syncpress` from a project script or package runner. The repository's
`bun run site ...` command is a contributor shortcut for running `src/cli.ts`.

<h3 id="build"><code>build</code></h3>

`build` creates a fresh application, validates and stages the project, runs all phases, and reconciles the destination only after the build is complete and has no error diagnostics. Success reports route-claim and input counts plus written, replaced, kept, and removed output counts. The CLI labels the route-claim count as `pages`; it includes authored pages, redirects, and generated pagination routes.

A failure detected before reconciliation leaves the preceding destination tree unchanged. Stale output is removed only as part of successful reconciliation.

Installation compares the destination with its earlier snapshot, prepares a complete tree beside it, moves the previous destination aside, and installs the prepared tree. A build whose snapshot is stale fails with `INSTALLATION_FAILED` and a `SNAPSHOT_MISMATCH` diagnostic instead of overwriting newer output. Retry as a fresh build. Other installation cause diagnostics include `INSTALL_INVALID_TREE`, `INSTALLATION_FAILED`, and `RESTORATION_FAILED`; these identify invalid staged data, a failed installation, and failed restoration respectively.

If a swap fails after moving the old tree, Syncpress attempts to restore it. Failed restoration or process termination during these renames can leave the destination absent and the previous tree in a sibling transaction directory named `.<destination>.installing-*`. Do not treat the replacement as durable across arbitrary filesystem or process failure.

### `build --watch`

Watch mode performs a strict initial build, monitors the project recursively, and coalesces bursts of changes. It pins the initial build's resolved output directory. Editing `paths.output` does not move an active session; restart to pick up a different configured destination. The watcher ignores that directory and its sibling installation transaction directories. Changes during a rebuild can queue another rebuild.

An initial build failure prevents the session from starting. Later rebuild failures report diagnostics and leave the watcher attending changes. Pre-install failures leave the last output intact; a failed swap has the restoration limits described above. Each rebuild uses a fresh application.

### `dev`

Development mode serves the watch session's pinned destination. The CLI listens on `127.0.0.1:3000` by default; `--port` accepts an integer from 1 through 65535. The programmatic server accepts only loopback hosts: dotted IPv4 literals in `127.0.0.0/8`, `::1`, and `localhost` (normalized to `127.0.0.1`). Other hosts return `NON_LOOPBACK_HOST`. In URLs, use brackets for IPv6, for example `http://[::1]:3000/`.

HTML responses receive an EventSource client. After a build installs and the server accepts the publication, Live Reload notifies connected clients. A failed rebuild does not trigger a reload. HTTP reads may see a missing path during the directory swap or see new files before the notification; delivery of reload events is best effort.

Use this server only for local development.

The current server maps request paths directly into the output directory. A project with a non-root `site.basePath` emits prefixed links that require a local server mounted under that prefix. Use the built-in server directly with `site.basePath: /`.

### `inspect`

`inspect` accepts a canonical route beginning with `/` or a content-root-relative page path. It reports the source, selected layout and transitive partials, layered data origins, collection positions, observed inputs, render attempt and conversion data, output claims, route claims, and diagnostics. Each output includes its `claim` identifier. Inspection uses an isolated application; it neither installs output nor computes stale reasons against a previous build.

## Deployment settings

Deployment work runs after authored pages have settled and participates in route and output collision checks.

### Not-found page and `.nojekyll`

`deploy.nojekyll: true` emits an empty `.nojekyll`. `deploy.requireNotFound: true` requires an authored document whose canonical route is `/404.html`.

### Sitemap

`deploy.sitemap: true` emits `sitemap.xml`. A valid `site.origin` is required. The sitemap excludes `/404.html` and redirect routes and includes generated pagination routes.

### Atom feed

```yaml
deploy:
  feed:
    collection: posts
    path: feed.xml
    title: Engineering notes
    description: Recent changes.
```

The named collection must exist. The output `path` defaults to `feed.xml`; if specified, it must be a nonempty portable output path. Set `site.origin`; omitting it produces `ORIGIN_REQUIRED`. An unknown collection produces `FEED_COLLECTION_NOT_FOUND`. Each card is checked for a claimed URL and a date in `YYYY-MM-DD` or RFC 3339 with an explicit time zone. An invalid card reports `INVALID_FEED_ENTRY` at `deploy.feed`; identical diagnostics at that location may be combined. An invalid entry prevents feed generation and blocks publication.

A path such as `feeds/index.html` has canonical feed URL `/feeds/` before projection through the base path and origin. The feed uses the newest entry timestamp, or `1970-01-01T00:00:00Z` when the collection is empty.

The feed title uses `deploy.feed.title`, then `site.title`, then `Syncpress`. The subtitle uses `deploy.feed.description`, then `site.description`. An entry uses `data.title` or `Untitled page`, and its summary uses the rendered excerpt or `data.description`. Each fallback takes the first text value, even if it is explicitly empty. Empty subtitles and summaries are omitted; nonempty summaries are escaped in `<summary type="html">`.

### Redirects

```yaml
deploy:
  redirects:
    /old-guide/: /guide/
    /external/: https://example.com/reference
```

Keys are canonical site-relative routes. Targets are canonical site-relative routes or HTTP(S) URLs. Redirect cycles and route collisions are errors. Redirect output uses static HTML; host-specific redirect behavior requires separate host configuration.

### Pagination

```yaml
deploy:
  pagination:
    archive:
      collection: posts
      perPage: 20
      route: /archive/:page/
      template: archive.html
      title: Article archive
```

`perPage` must be a positive safe integer. The route must contain exactly one `:page` marker and expand to canonical routes. The collection and the selected layout must exist. Omit `template` to use `page.html`; an explicit empty template name is an error. Pagination generates one page even for an empty collection and participates in ordinary route collision checks.

The pagination layout receives the ordinary `site`, `collections`, and `page` values plus:

| Value | Meaning |
| --- | --- |
| `pagination.collection` | Configured collection name. |
| `pagination.current` | One-based page number. |
| `pagination.pages` | Total page count; at least one. |
| `pagination.items` | Collection cards for the current slice, with the normal `data`, `url`, `excerpt`, and `source.path` fields. |
| `pagination.previous` | Previous canonical route; absent on the first page. |
| `pagination.next` | Next canonical route; absent on the last page. |

For generated page number `N`, `page.source.path` is `[generated]/<pagination-name>/N`. `page.data` contains `section: Collection page`, the configured title, and an empty description. `page.content` is a generated list of the current cards. A custom layout may render `pagination.items` instead.

## Failure classes

At the build and inspection boundary, a missing required input or a non-text or malformed Unicode value returns `INVALID_INPUT`. Omitted or `null` build destinations select the configured output at that boundary. Empty text is different: it returns `INVALID_DIRECTORY`, `INVALID_DESTINATION`, or `INVALID_TARGET`, depending on the argument. These failures occur before staging. The public JavaScript functions and CLI supply their documented defaults; see [programmatic errors](./programmatic-api.md#errors) for how errors surface there.

Staging reports project-boundary failures such as missing roots, inaccessible entries, unsupported symbolic links or file kinds, and [overlapping or escaping project places](./configuration.md#paths). A `site.yaml` that is not UTF-8 reports `INVALID_ENCODING`. An unusable destination may report `INVALID_DESTINATION` or `DESTINATION_UNAVAILABLE` before installation.

Independent build errors accumulate. Route conflicts report `ADDRESS_TAKEN`; competing output claims report `PATH_CONTESTED`. Body conversion can report `CONVERSION_FAILED`. An error aborts only the affected page's attempt when it is attributable to that page, but blocks publication of the entire build. Missing relative targets, unpublished document targets, and site-absolute paths absent from the completed route and output set remain warnings.

Diagnostics use `SEVERITY CODE source:line:column: message` when a source position is available. Configuration diagnostics point to YAML nodes. Liquid diagnostics point to the named template or authored body; body positions account for front matter. Generated references may not have authored coordinates. Successful CLI builds print warnings to standard error; successful programmatic builds return them in `BuildResult.diagnostics`.
