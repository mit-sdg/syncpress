import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assembleSyncpress } from "@syncpress/assembly";
import { syncpressComputations as C } from "../../src/compositions/computations.ts";

async function configure(source: string) {
  const app = assembleSyncpress();
  const root = await app.concepts.Filing.ensureRoot({ name: "settings" }) as { root: string };
  const { file } = await app.concepts.Filing.putFile({ root: root.root, path: "site.yaml", content: new TextEncoder().encode(source) }) as { file: string };
  expect(await app.concepts.Configuring.load({ subject: file, source, schema: C.syncpressConfigSchema() })).toMatchObject({ status: "accepted" });
  return app;
}

test("two invalid collection declarations retain their own YAML coordinates", async () => {
  const app = await configure(`collections:
  first:
    match: "["
  second:
    match: "["
`);
  const diagnostics = await app.concepts.Diagnosing._all();
  expect(diagnostics.map(({ source, line, column, code }) => ({ source, line, column, code }))).toEqual([
    { source: "site.yaml", line: 3, column: 12, code: "INVALID_SELECTOR" },
    { source: "site.yaml", line: 5, column: 12, code: "INVALID_SELECTOR" },
  ]);
});

test("content loading installs the complete ordered layer list before routing and indexing", async () => {
  const app = await configure(`defaults:
  - match: "**/*.md"
    values: {title: general, section: posts}
  - match: "posts/*.md"
    values: {title: specific}
collections:
  posts:
    match: "posts/*.md"
`);
  const project = await mkdtemp(join(tmpdir(), "syncpress-sources-"));
  try {
    await mkdir(join(project, "posts"));
    await writeFile(join(project, "posts", "index.md"), "---\ntitle: authored\nbuild:\n  route: /custom/\n---\n# Post\n");
    const { Filing, Layering, Routing, Cataloging, Diagnosing } = app.concepts;
    const loaded = await Filing.replaceTreeFromDirectory({ name: "content", directory: project });
    if (!("status" in loaded) || loaded.status !== "loaded" || typeof loaded.root !== "string") throw new Error(JSON.stringify(loaded));
    const [entry] = await Filing._at({ root: loaded.root, path: "posts/index.md" });
    const file = entry!.file;
    expect((await Layering._layers({ subject: file })).map(({ rank }) => rank)).toEqual([0, 1, Number.MAX_SAFE_INTEGER]);
    expect(await Routing._address({ owner: C.routeOwnerForFile({ file }) })).toEqual([{ address: "/custom/" }]);
    const [catalog] = await Cataloging._named({ name: "posts" });
    expect(await Cataloging._entries({ catalog: catalog!.catalog })).toMatchObject([
      { item: file, card: { data: { title: "authored", section: "posts" }, url: "/custom/", excerpt: null } },
    ]);
    expect(await Diagnosing._all()).toEqual([]);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
