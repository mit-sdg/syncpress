---
title: Why build a static site generator with a sync engine?
date: 2026-07-31
description: What synchronization adds to a static build, where the design pays off, and where an ordinary pipeline remains the better choice.
featured: true
topics: [architecture, reactions, site-building]
---

A static site generator usually expresses its work as an imperative sequence that reads a directory, transforms each document, and writes another directory.

Syncpress uses synchronization when pages share routes, collections, templates, links, generated assets, and deployment files. Work that begins with one source file can affect output across the site. Publication begins after every required part of the build completes successfully.

<!--more-->

## One post, several consequences

Adding a Markdown post changes more than one file. Its route makes it eligible for collections, where its position can change the home page, the archive, and the feed. A link in its body uses the target's published route, while a referenced image can produce an original copy and several renditions. Only after those references finish does the layout receive the final body.

An ordered pipeline with a shared build context works well while the number of stages and shared decisions stays small. The hard part starts when multiple features can claim the same route or file, or when an asynchronous branch can finish without delivering the result another branch needs.

Syncpress uses a narrowly scoped owner for each decision. Routing arbitrates addresses; Manifesting arbitrates output paths. The Assets composition can combine a Filing result, a Routing claim, and a waiting Referencing record without becoming the owner of any of them. This lets a generated archive and an authored page meet the same collision rule even though they originate in different parts of the build.

## A page can finish without the site being ready

Consider a missing layout in a two-page site. The page with a valid layout can commit its Manifesting attempt. The other page's attempt aborts and keeps its diagnostic. This is different from stopping the whole run at the first failure, and different again from writing the first page to disk while the second is still rendering.

Build uses settlement barriers where consumers need complete sets: Sources establishes the route and collection model before layouts read it, and Deployment adds pagination routes before the sitemap reads the final route set. At each barrier, Build checks for required results rather than treating an empty work queue as a success signal. Missing output references warn; errors such as a route collision or failed image transformation prevent publication.

Installing receives the sealed tree only after the gate passes. It compares the destination with its earlier snapshot before swapping the tree in. The swap is not a durable filesystem transaction: failed restoration or process termination during the renames can leave the destination absent. See [operations](../reference/operations.md#build) for recovery limits.

## Why that helps in a watch session

A failed template edit should not replace the last successful preview. The session keeps its initial destination, starts a fresh batch for each rebuild, and triggers reload only after successful publication. Fixing the template can therefore recover on the next build without restarting the session.

An ordinary build log tells you which actions ran. [Inspection](../reference/programmatic-api.md#inspectsite) answers a different question: which default supplied a value, which templates were used, which collections contain the page, and which output claim represents the committed result. It builds its own model without publishing, so it does not depend on a previous watch session.

## Where the design costs us

Watch is not incremental compilation: a rebuild does the work again and keeps byte-identical output at installation. The gates also constrain when branches may run. Those costs make sense for this publisher because collections, generated routes, responsive assets, and diagnostics all depend on shared facts. For a directory of Markdown and a couple of templates, an ordinary loop is often simpler.

The [design overview](../about.md#build-lifecycle) traces the same boundaries from an admitted request to a published directory. They are an internal way to organize the build, not a plug-in API or a requirement on the static host.
