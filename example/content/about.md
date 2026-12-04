---
title: How Syncpress is built
description: The design boundaries, batch model, transactions, and selected composition paths behind Syncpress.
group: implementation
order: 1
featured: true
topics: [site-building, configuration]
build:
  route: /internals/
---

<h2 id="build-lifecycle">Design overview</h2>

A Syncpress build keeps two decisions separate: whether each page has produced a complete result, and whether the site is ready to publish. A page can finish while another page fails. The resulting output is still private to the build until the whole site is ready.

## Concepts own facts; composition connects them

Syncpress assembles 22 concepts. Each owns a contract that can be tested independently. Routing decides who owns a canonical address; Manifesting decides who owns an output path. These are different decisions: a public download can compete with a page's output without claiming a route. Installing is separate from both. It reconciles a complete tree at the destination and reports the result of that filesystem operation.

The seven composition groups connect those decisions. **Configuration** validates and distributes policy; **Sources** turns staged files into layered documents, routes, and collection cards. Once those facts are available, **Rendering** begins page attempts and **Assets** answers references that would otherwise leave those attempts waiting. **Deployment** adds generated routes and artifacts to the same model. **Build** decides when enough work has settled to advance or answer the caller. **Sessions** connects the batch to CLI, watch, and preview operations without making publication decisions for it.

The [composition designs](https://github.com/mit-sdg/syncpress/tree/main/design/compositions) explain those obligations. The [concept registrations](https://github.com/mit-sdg/syncpress/blob/main/src/concepts.ts) and [concept specifications](https://github.com/mit-sdg/syncpress/tree/main/design/concepts) describe the individual owners.

## A batch advances on established facts

Build grounds the project and loads configuration before asking for the source trees. It checks that the places required by the request are disjoint. Then it waits for the source index: authored route claims must exist before collection cards can carry their URLs, and collections must be ordered before layouts and pagination use them.

Each wave advances after its ordinary reactions settle and its completion gate holds. Settlement alone is not success: no work being left to schedule does not prove that every expected output was produced. Build reads the concepts' state for that evidence.

During rendering, a routed page opens a Manifesting attempt. Liquid, markup conversion, resolved body references, layout evaluation, and final reference processing must finish before its staged HTML becomes a committed output. A diagnosed page failure aborts that page's attempt, not other pages' attempts. That lets independent failures surface without letting partial page output count as complete.

Deployment adds work such as redirects, pagination, and Atom during the rendering wave. Sitemap generation waits for the final route set. Publication requires a sealed manifest, complete required outputs, and no error diagnostics. Installing checks the destination against its earlier snapshot before swapping in the tree. It reports success and file counts only after installation, not merely after the manifest has sealed. See [operations](/reference/operations/#build) for the limits of restoration.

## Batches and sessions have different lifetimes

The [package API](./reference/programmatic-api.md) keeps engine applications internal. Each build or inspection runs in a fresh batch; inspection forms a read-only explanation instead of installing a tree. Watch and preview keep controllers alive while creating a new batch for each rebuild. Both keep the initial destination for the session. A failed rebuild reports errors without asking the preview server to publish or reload; the next edit can trigger a fresh attempt.

The [selected composition paths](./internals/reactions.md) show how to trace this behavior in the design and generated assembly. Concept tests establish local invariants, and the [example golden](https://github.com/mit-sdg/syncpress/blob/main/tests/golden/example-site.json) verifies the assembled output byte for byte.
