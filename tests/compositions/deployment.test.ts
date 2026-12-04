import { expect, test } from "bun:test";
import { assembleSyncpress } from "@syncpress/assembly";
import { syncpressComputations as C } from "../../src/compositions/computations.ts";

async function openManifest(source: string) {
  const app = assembleSyncpress();
  const { Filing, Configuring, Manifesting } = app.concepts;
  const root = await Filing.ensureRoot({ name: "settings" }) as { root: string };
  const { file } = await Filing.putFile({ root: root.root, path: "site.yaml", content: new TextEncoder().encode(source) }) as { file: string };
  expect(await Configuring.load({ subject: file, source, schema: C.syncpressConfigSchema() })).toMatchObject({ status: "accepted" });
  await Reflect.apply(Manifesting.open, Manifesting, [{}]);
  await app.whenIdle();
  return { app, file };
}

test("opening the manifest stages the exact configured marker claim, but not the later sitemap", async () => {
  const { app, file } = await openManifest("site:\n  origin: https://example.test\ndeploy:\n  nojekyll: true\n  sitemap: true\n");
  const { Configuring, Manifesting } = app.concepts;
  const [{ node }] = await Configuring._node({ subject: file, path: ["deploy", "nojekyll"] });
  const entries = await Manifesting._byProducer({ producer: C.routeOwnerForFile({ file }) });
  expect(entries.map(({ path, claim }) => ({ path, claim }))).toEqual([
    { path: ".nojekyll", claim: C.artifactClaimForNode({ node }) },
  ]);
  expect(await Manifesting._intent({ path: "sitemap.xml" })).toEqual([]);
});

test("the fixed Atom source uses the canonical output route and a clock-free epoch", async () => {
  const { app } = await openManifest(`site:
  origin: https://example.test
  basePath: /docs/
collections:
  posts:
    match: "**/*.md"
deploy:
  feed:
    collection: posts
    path: feeds/index.html
    title: "A & B \\x01"
`);
  const [entry] = await app.concepts.Manifesting._entries();
  expect(entry?.path).toBe("feeds/index.html");
  const xml = new TextDecoder().decode(entry?.content);
  expect(xml).toContain("<id>https://example.test/docs/feeds/</id>");
  expect(xml).toContain("<title>A &amp; B �</title>");
  expect(xml).toContain("<updated>1970-01-01T00:00:00Z</updated>");
  expect(xml).not.toContain("<entry>");
});

test.each([
  ["non-text site metadata uses the final fallback", "  title: 42\n  description: [not, text]\n", "", "Syncpress", ""],
  ["empty feed metadata overrides site text", "  title: Site\n  description: Site description\n", '    title: ""\n    description: ""\n', "", ""],
  ["configured feed metadata overrides site text", "  title: Site\n  description: Site description\n", "    title: Feed\n    description: Feed description\n", "Feed", "Feed description"],
])("Atom metadata: %s", async (_case, site, feed, title, subtitle) => {
  const { app } = await openManifest(`site:\n  origin: https://example.test\n${site}collections:\n  posts: { match: "**/*.md" }\ndeploy:\n  feed:\n    collection: posts\n${feed}`);
  const [entry] = await app.concepts.Manifesting._entries();
  expect(entry?.path).toBe("feed.xml");
  const xml = new TextDecoder().decode(entry?.content);
  expect(xml).toContain(`<title>${title}</title>`);
  if (subtitle === "") expect(xml).not.toContain("<subtitle>");
  else expect(xml).toContain(`<subtitle>${subtitle}</subtitle>`);
});

test("independent deployment failures retain all diagnostics", async () => {
  const { app } = await openManifest(`deploy:
  pagination:
    journal:
      collection: missing-pages
      perPage: 2
      route: /page/:page/
      template: page.html
  feed:
    collection: missing-feed
    path: feed.xml
`);
  expect((await app.concepts.Diagnosing._all()).map(({ code }) => code).sort()).toEqual([
    "FEED_COLLECTION_NOT_FOUND",
    "ORIGIN_REQUIRED",
    "PAGINATION_COLLECTION_NOT_FOUND",
    "TEMPLATE_NOT_FOUND",
  ]);
  expect(await app.concepts.Manifesting._entries()).toEqual([]);
});
