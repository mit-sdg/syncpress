import { expect, test } from "bun:test";
import { assemble } from "@mit-sdg/sync-engine/assembly";
import { applicationConceptSet } from "@syncpress/concepts";
import * as fullSite from "../../src/compositions/full-site.ts";
import { syncpressComputations as C } from "../../src/compositions/computations.ts";

async function render(body: string, layout: string) {
  // Seed the accepted and routed page before exercising the manifest-open wave.
  const instances = applicationConceptSet.implementations();
  const { Filing, Configuring, Converting, DocumentParsing, Layering, Routing, Templating } = instances;
  const settings = await Filing.ensureRoot({ name: "settings" });
  const site = await Filing.putFile({ root: settings.root, path: "site.yaml", content: new Uint8Array() });
  await Configuring.load({ subject: site.file, source: "{}", schema: C.syncpressConfigSchema() });
  const root = await Filing.ensureRoot({ name: "content" });
  const content = new TextEncoder().encode(body);
  const { file } = await Filing.putFile({ root: root.root, path: "post.md", content });
  await DocumentParsing.parseDocument({ subject: file, text: body });
  await Layering.setLayers({ subject: file, layers: [{ rank: 0, values: { title: "Post" } }] });
  const producer = C.routeOwnerForFile({ file });
  await Routing.claim({ owner: producer, address: "/post/" });
  await Converting.declareProfile({ name: "markdown", kind: "markdown", extensions: [], raw: true, headingIds: false });
  await Templating.define({ name: "page.html", source: layout });
  const app = assemble({ conceptSet: applicationConceptSet, instances, composition: { fullSite } });
  await Reflect.apply(app.concepts.Manifesting.open, app.concepts.Manifesting, [{}]);
  await app.whenIdle();
  return { app, producer };
}

test("rendered page HTML commits only after the completed layout is staged", async () => {
  const { app, producer } = await render("# Post\n", "<main>{{ page.content }}</main>");
  const { Manifesting } = app.concepts;
  expect(await Manifesting._latestAttempt({ producer })).toEqual([{ attempt: 1, state: "COMMITTED" }]);
  const [entry] = await Manifesting._entries();
  expect(entry?.path).toBe("post/index.html");
  expect(new TextDecoder().decode(entry?.content)).toBe("<main><h1>Post</h1>\n</main>");
});

test("a layout failure aborts the attempt and leaves no staged artifacts visible", async () => {
  const { app, producer } = await render("# Post\n", "{{ missing }}");
  const { Diagnosing, Manifesting } = app.concepts;
  expect(await Manifesting._latestAttempt({ producer })).toEqual([{ attempt: 1, state: "ABORTED" }]);
  expect(await Manifesting._entries()).toEqual([]);
  expect((await Diagnosing._all()).map(({ code }) => code)).toEqual(["UNDEFINED_VARIABLE"]);
  const late = await Manifesting.intend({ producer, claim: C.artifactClaimForOwner({ owner: producer }), attempt: 1, path: "post/index.html", content: "late", medium: "text/html" });
  expect(late).toMatchObject({ status: "attempt-closed" });
  expect(await Manifesting._entries()).toEqual([]);
});

test("multiple missing canonical references warn once after the manifest seals", async () => {
  const { app } = await render("# Post\n", '<a href="/missing/?page=1">one</a><a href="/missing/#anchor">two</a>');
  expect(await app.concepts.Diagnosing._all()).toEqual([]);
  await Reflect.apply(app.concepts.Manifesting.seal, app.concepts.Manifesting, [{}]);
  await app.whenIdle();
  const diagnostics = await app.concepts.Diagnosing._all();
  expect(diagnostics.map(({ severity, code, source }) => ({ severity, code, source }))).toEqual([
    { severity: "warning", code: "MISSING_OUTPUT_REFERENCE", source: "/missing/" },
  ]);
});

test("a relative layout reference is diagnosed and aborts the authored attempt", async () => {
  const { app, producer } = await render("# Post\n", '<a href="local">{{ page.content }}</a>');
  expect(await app.concepts.Manifesting._latestAttempt({ producer })).toEqual([{ attempt: 1, state: "ABORTED" }]);
  expect((await app.concepts.Diagnosing._all()).map(({ code }) => code)).toEqual(["RELATIVE_LAYOUT_REFERENCE"]);
});
