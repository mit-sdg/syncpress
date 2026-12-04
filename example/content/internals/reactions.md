---
title: Selected composition paths
description: Representative reaction chains that show how Syncpress routes, renders, diagnoses, and publishes work.
group: implementation
order: 2
topics: [architecture, reactions, concepts]
---

A reaction asks for a transition after it observes an action outcome. The outcome explains why the reaction is eligible; a query supplies the current facts needed to decide whether it should act. Following both makes the difference between “this happened” and “the next step is safe to start” visible.

## From YAML to routes

The [Build design](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Build.md) starts the first wave by grounding the requested project and admitting `site.yaml`. Filing loads the file, and Configuring checks it against the application's schema. [Configuration](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Configuration.md) distributes accepted sections to the concepts that own their meaning. For example, Converting validates and stores Markdown profiles rather than asking the YAML parser to understand Markdown.

The source wave starts after configuration settles successfully. [Sources](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Sources.md) combines applicable defaults and front matter in one Layering update per document. Then a published page claims an explicit address or gets one from its source path. Collection cards use the claimed address, so a path in the source tree is never mistaken for a published URL.

## From a body to one committed page

[Rendering](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Rendering.md) opens a Manifesting attempt per routed page. Templating evaluates the body, Converting applies its markup profile, and Referencing collects body references. The layout cannot run until those references finish: its `page.content` includes rewritten links and responsive image markup, not an intermediate body.

[Assets](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Assets.md) answers a reference to a document using its published route. For a regular file it stages a copy under the content-relative output path. A responsive image needs more evidence: Transcoding validates the bytes and produces renditions, and Embedding can finish only after the required claims exist. The final scan has different rules from the body scan. A layout-introduced relative reference is an error because the layout has no content-relative source directory.

A failure carries source coordinates or producer context into Diagnosing. It aborts the affected page's open attempt; another page can still have a committed result. Neither a committed page nor a clean diagnostic state alone is enough to authorize installation.

## From a settled manifest to a boundary answer

[Deployment](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Deployment.md) submits redirects, pagination, markers, and feeds to the same route and output ownership checks as authored work. The sitemap is produced later, after the generated routes exist. No declaration gets priority simply by being the last one to finish.

Build waits for a settlement frontier, where ordinary work of that flow has drained. Each wave checks its gate against current concept state and either starts the next wave or stops the delivery. When the publication gate is ready, a reaction sends the sealed tree to Installing. The endpoint answers from the recorded installation result after settlement. Inspection instead forms an explanation from the same model and never asks Installing to publish.

[Sessions](https://github.com/mit-sdg/syncpress/blob/main/design/compositions/Sessions.md) handles the retained watch and preview operations. A settled file-change batch can request a new build; it cannot make an incomplete build publish. Preview reload follows successful installation.

## Trace a declaration

Start with a declaration in the design, such as `fullSite.build.LoadSettingsFile`. Read its source in [`src/compositions/build.ts`](https://github.com/mit-sdg/syncpress/blob/main/src/compositions/build.ts), then use [`generated/syncpress.md`](https://github.com/mit-sdg/syncpress/blob/main/generated/syncpress.md) for the expanded execution structure. The generated read-back is a static description, not an occurrence log. The [concept specifications](https://github.com/mit-sdg/syncpress/tree/main/design/concepts) define the actions and queries that make its conditions meaningful.
