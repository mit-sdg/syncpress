import { expect, spyOn, test } from "bun:test";
import * as fs from "node:fs/promises";
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createSyncpressRuntime } from "@compositions/api.ts";

const BATCH_TIMEOUT_MS = 4_000;

type Summary = {
  pages: number;
  files: number;
  policy: unknown;
  destination: string | null;
  diagnostics: { code: string; message: string; source: string | null }[];
};

async function project(configuration = "{}\n"): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "syncpress-endpoints-"));
  await Promise.all([
    mkdir(join(directory, "content")),
    mkdir(join(directory, "templates")),
    mkdir(join(directory, "public")),
  ]);
  await writeFile(join(directory, "site.yaml"), configuration);
  await writeFile(join(directory, "templates", "page.html"), "<!doctype html><title>x</title>{{ page.content }}\n");
  return directory;
}

function runtime() {
  const { application, gateway } = createSyncpressRuntime();
  return {
    application,
    build: (input: { directory: string; destination?: string }) =>
      gateway.invoke("/site/build", input, { timeoutMs: BATCH_TIMEOUT_MS }),
    inspect: (input: { directory: string; target: string }) =>
      gateway.invoke("/site/inspect", input, { timeoutMs: BATCH_TIMEOUT_MS }),
    async summary(): Promise<Summary> {
      const answer = await gateway.invoke("/site/summary", {});
      if (!answer.ok) throw new Error(JSON.stringify(answer.error));
      return answer.value.summary as unknown as Summary;
    },
  };
}

test("an empty project builds into its configured output and reports what it staged", async () => {
  const directory = await project();
  try {
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({
      ok: true,
      value: { written: 0, replaced: 0, kept: 0, removed: 0 },
    });

    const staged = await summary();
    expect(staged).toMatchObject({ pages: 0, files: 2, diagnostics: [] });
    expect(staged.destination).toBe(join(directory, "dist"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a minimal site uses the default Markdown, image, and deployment policies", async () => {
  const directory = await project();
  try {
    await writeFile(join(directory, "content", "index.md"), "## Say hello\n\n<span>Raw HTML</span>\n");
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({ ok: true });

    const output = join(directory, "dist");
    expect(await readdir(output)).toEqual(["index.html"]);
    const html = await readFile(join(output, "index.html"), "utf8");
    expect(html).toContain('<h2 id="say-hello">Say hello</h2>');
    expect(html).toContain("<span>Raw HTML</span>");
    expect(await summary()).toMatchObject({
      destination: output,
      diagnostics: [],
      policy: {
        site: { basePath: "/" },
        paths: { content: "content", templates: "templates", public: "public", assets: "assets", output: "dist" },
        defaults: [],
        collections: [],
        markdown: {
          extensions: ["tables", "footnotes", "strikethrough", "autolinks"],
          raw: true,
          headingIds: true,
          excerptSeparator: "",
        },
        images: { widths: [480, 960, 1440], formats: ["avif", "webp", "original"] },
        deploy: { nojekyll: false, requireNotFound: false, sitemap: false, redirects: {}, pagination: {} },
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a site can disable generated Markdown heading IDs", async () => {
  const directory = await project("markdown:\n  headingIds: false\n");
  try {
    await writeFile(join(directory, "content", "index.md"), "# Plain heading\n");
    const { build } = runtime();

    expect(await build({ directory })).toMatchObject({ ok: true });
    expect(await readFile(join(directory, "dist", "index.html"), "utf8")).toContain(
      "<h1>Plain heading</h1>",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("omitted deployment settings restore the legacy feed bytes and pagination layout", async () => {
  const directory = await project(`site:
  origin: https://example.test
  basePath: /docs/
  title: Site & Notes
  description: Site <summary>
collections:
  posts:
    match: "posts/*.md"
    sort: { by: data.date }
deploy:
  feed: { collection: posts }
  pagination:
    journal: { collection: posts, perPage: 1, route: "/journal/:page/" }
`);
  try {
    const posts = join(directory, "content", "posts");
    await mkdir(posts);
    await writeFile(join(posts, "first.md"), "---\ndate: 2026-08-01\ndescription: Plain & notes\n---\nFirst post.\n");
    await writeFile(join(posts, "second.md"), '---\ndate: 2026-08-02\ntitle: ""\n---\nSecond post.\n');
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({ ok: true });
    expect(await summary()).toMatchObject({ diagnostics: [], policy: { deploy: {
      feed: { collection: "posts", path: "feed.xml" },
      pagination: { journal: { template: "page.html" } },
    } } });
    // Exact feed bytes from deploymentFeedPreparation on chore/sync-engine-1.2.
    expect(await readFile(join(directory, "dist", "feed.xml"), "utf8")).toBe([
      '<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">',
      "<id>https://example.test/docs/feed.xml</id><title>Site &amp; Notes</title><subtitle>Site &lt;summary&gt;</subtitle>",
      '<updated>2026-08-02T00:00:00Z</updated><link href="https://example.test/docs/feed.xml"/>',
      "<entry><id>https://example.test/docs/posts/first/</id><title>Untitled page</title>",
      '<link href="https://example.test/docs/posts/first/"/><updated>2026-08-01T00:00:00Z</updated>',
      '<summary type="html">Plain &amp; notes</summary></entry>',
      "<entry><id>https://example.test/docs/posts/second/</id><title></title>",
      '<link href="https://example.test/docs/posts/second/"/><updated>2026-08-02T00:00:00Z</updated></entry></feed>\n',
    ].join(""));
    const archive = await readFile(join(directory, "dist", "journal", "1", "index.html"), "utf8");
    expect(archive).toContain("<!doctype html><title>x</title>");
    expect(archive).toContain('<a href="/docs/posts/first/">Untitled page</a>');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test.each([
  ["feed path", '  feed: { collection: posts, path: "" }', "INVALID_FIELD"],
  ["pagination template", '  pagination:\n    journal: { collection: posts, perPage: 1, route: "/journal/:page/", template: "" }', "TEMPLATE_NOT_FOUND"],
])("an explicit empty %s is not defaulted", async (_field, deploy, code) => {
  const directory = await project(`site: { origin: https://example.test }\ncollections: { posts: { match: "**/*.md" } }\ndeploy:\n${deploy}\n`);
  try {
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({ ok: false, error: { kind: "domain", value: "BUILD_HAS_ERRORS" } });
    expect((await summary()).diagnostics).toContainEqual(expect.objectContaining({ source: "site.yaml", code }));
    await expect(readdir(join(directory, "dist"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a literal false feed builds exactly like an omitted feed", async () => {
  const directory = await project("deploy: {}\n");
  try {
    const output = join(directory, "dist");
    await writeFile(join(directory, "content", "index.md"), "## No feed\n");
    const omitted = runtime();
    expect(await omitted.build({ directory })).toMatchObject({ ok: true, value: { written: 1 } });
    expect(await readdir(output)).toEqual(["index.html"]);
    const before = await omitted.summary();
    expect(before.diagnostics).toEqual([]);

    await writeFile(join(directory, "site.yaml"), "deploy:\n  feed: false\n");
    const disabled = runtime();
    expect(await disabled.build({ directory })).toMatchObject({
      ok: true, value: { written: 0, replaced: 0, kept: 1, removed: 0 },
    });
    expect(await readdir(output)).toEqual(["index.html"]);
    expect(await disabled.summary()).toEqual(before);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a literal true feed is rejected at its YAML location", async () => {
  const directory = await project("deploy:\n  feed: true\n");
  try {
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({ ok: false, error: { kind: "domain", value: "BUILD_HAS_ERRORS" } });
    expect((await summary()).diagnostics).toEqual([
      expect.objectContaining({ code: "INVALID_FIELD", source: "site.yaml", line: 2, column: 9 }),
    ]);
    await expect(readdir(join(directory, "dist"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("an explicit destination replaces the configured output without requiring containment", async () => {
  const directory = await project();
  const destination = await mkdtemp(join(tmpdir(), "syncpress-endpoints-output-"));
  try {
    const { build, summary } = runtime();
    expect((await build({ directory, destination })).ok).toBe(true);
    expect((await summary()).destination).toBe(destination);
    await expect(readdir(join(directory, "dist"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await rm(directory, { recursive: true, force: true });
    await rm(destination, { recursive: true, force: true });
  }
});

test("an install failure is acknowledged from its recorded outcome and restores the prior output", async () => {
  const directory = await project();
  const destination = join(directory, "dist");
  const rename = fs.rename;
  const failure = spyOn(fs, "rename").mockImplementation(async (source, target) => {
    if (typeof source === "string" && basename(source) === "next" && target === destination) throw new Error("Injected install failure");
    return rename(source, target);
  });
  try {
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "last successful build");
    const { application, build, summary } = runtime();
    expect(await build({ directory })).toEqual({ ok: false, error: { kind: "domain", value: "INSTALLATION_FAILED" } });
    expect(await application.concepts.Installing._installation()).toMatchObject({ status: "failed", code: "INSTALLATION_FAILED" });
    expect(await application.concepts.DeliveryArbitration._active()).toEqual([]);
    expect((await summary()).diagnostics).toContainEqual(expect.objectContaining({ code: "INSTALLATION_FAILED", source: destination }));
    expect(await readFile(join(destination, "previous.txt"), "utf8")).toBe("last successful build");
  } finally {
    failure.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});

test("a missing site directory is diagnosed rather than left to time out", async () => {
  const { build, summary } = runtime();
  const directory = join(tmpdir(), "syncpress-endpoints-absent", "nowhere");

  expect(await build({ directory })).toMatchObject({
    ok: false,
    error: { kind: "domain", value: "BUILD_HAS_ERRORS" },
  });
  expect((await summary()).diagnostics).toContainEqual(
    expect.objectContaining({ code: "LOCATION_MISSING", source: directory }),
  );
});

test("shared template failures settle as one specific diagnostic without late boundary answers", async () => {
  const directory = await project();
  const warnings = spyOn(console, "warn").mockImplementation(() => {});
  try {
    await writeFile(join(directory, "templates", "page.html"), "before\n{{ missing.value }}\n");
    await Promise.all([
      writeFile(join(directory, "content", "one.md"), "one\n"),
      writeFile(join(directory, "content", "two.md"), "two\n"),
      writeFile(join(directory, "content", "three.md"), "three\n"),
    ]);

    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({
      ok: false,
      error: { kind: "domain", value: "BUILD_HAS_ERRORS" },
    });
    expect((await summary()).diagnostics).toEqual([expect.objectContaining({
      code: "UNDEFINED_VARIABLE",
      source: "page.html",
      message: 'This Liquid template reads a context value that is not defined. Missing: "missing".',
    })]);
    expect(warnings).not.toHaveBeenCalled();
  } finally {
    warnings.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});

test("multiple body template failures aggregate without late boundary answers", async () => {
  const directory = await project();
  const warnings = spyOn(console, "warn").mockImplementation(() => {});
  try {
    await Promise.all([
      writeFile(join(directory, "content", "one.md"), "{{ absent }}\n"),
      writeFile(join(directory, "content", "two.md"), "{{ absent }}\n"),
      writeFile(join(directory, "content", "three.md"), "{{ absent }}\n"),
    ]);

    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({
      ok: false,
      error: { kind: "domain", value: "BUILD_HAS_ERRORS" },
    });
    expect((await summary()).diagnostics.map(({ code, source, message }) => ({ code, source, message }))).toEqual([
      {
        code: "UNDEFINED_VARIABLE",
        source: "one.md",
        message: 'This Liquid template reads a context value that is not defined. Missing: "absent".',
      },
      {
        code: "UNDEFINED_VARIABLE",
        source: "three.md",
        message: 'This Liquid template reads a context value that is not defined. Missing: "absent".',
      },
      {
        code: "UNDEFINED_VARIABLE",
        source: "two.md",
        message: 'This Liquid template reads a context value that is not defined. Missing: "absent".',
      },
    ]);
    expect(warnings).not.toHaveBeenCalled();
  } finally {
    warnings.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});

test("invalid untyped build and inspect inputs are rejected before a delivery starts", async () => {
  const { application } = createSyncpressRuntime();
  const gateway = createGateway({ application });
  expect(await gateway.invoke("/site/build", { directory: "./example", destination: 123 })).toMatchObject({
    ok: false,
    error: { kind: "framework", code: "INVALID_INPUT" },
  });
  expect(await gateway.invoke("/site/build", { directory: "./example", destination: "" })).toEqual({
    ok: false,
    error: { kind: "domain", value: "INVALID_DESTINATION" },
  });
  expect(await gateway.invoke("/site/build", { directory: "" })).toEqual({
    ok: false,
    error: { kind: "domain", value: "INVALID_DIRECTORY" },
  });
  expect(await gateway.invoke("/site/inspect", { target: "/" })).toMatchObject({
    ok: false,
    error: { kind: "framework", code: "INVALID_INPUT" },
  });
  expect(await gateway.invoke("/site/inspect", { directory: ".", target: false })).toMatchObject({
    ok: false,
    error: { kind: "framework", code: "INVALID_INPUT" },
  });
  expect(await gateway.invoke("/site/inspect", { directory: ".", target: "" })).toEqual({
    ok: false,
    error: { kind: "domain", value: "INVALID_TARGET" },
  });
  expect(await application.concepts.Locating._base()).toEqual([]);
});

test("invalid untyped watch inputs are rejected before a watch flow starts", async () => {
  const { gateway } = createSyncpressRuntime();
  expect(await gateway.invoke("/watch/open", { directory: "./example", settling: 75, output: 123 } as never)).toEqual({
    ok: false,
    error: { kind: "domain", value: "INVALID_WATCH" },
  });
});

test("a missing configuration file is diagnosed against the project", async () => {
  const directory = await mkdtemp(join(tmpdir(), "syncpress-endpoints-bare-"));
  try {
    const { build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({
      ok: false,
      error: { kind: "domain", value: "BUILD_HAS_ERRORS" },
    });
    expect((await summary()).diagnostics).toContainEqual(
      expect.objectContaining({ code: "FILE_MISSING", source: "site.yaml" }),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a configuration that is not UTF-8 text is diagnosed without an assessment", async () => {
  const directory = await project();
  try {
    await writeFile(join(directory, "site.yaml"), new Uint8Array([0xff]));
    const { application, build, summary } = runtime();
    expect(await build({ directory })).toMatchObject({
      ok: false,
      error: { kind: "domain", value: "BUILD_HAS_ERRORS" },
    });
    expect((await summary()).diagnostics).toContainEqual(expect.objectContaining({ code: "INVALID_TEXT" }));
    const [settings] = await application.concepts.Filing._named({ name: "settings" });
    expect(settings).toBeDefined();
    const [source] = await application.concepts.Filing._at({ root: settings!.root, path: "site.yaml" });
    expect(source).toBeDefined();
    expect(await application.concepts.Configuring._accepted({ subject: source!.file })).toEqual([]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a source root that escapes the site through a symbolic link is diagnosed", async () => {
  const directory = await project("paths:\n  content: linked/content\n");
  const outside = await mkdtemp(join(tmpdir(), "syncpress-endpoints-outside-"));
  try {
    await mkdir(join(outside, "content"));
    await symlink(outside, join(directory, "linked"));
    const { build, summary } = runtime();
    expect((await build({ directory })).ok).toBe(false);
    expect((await summary()).diagnostics).toContainEqual(
      expect.objectContaining({
        code: "OUTSIDE_PROJECT",
        source: join(directory, "linked/content"),
        message: "A configured place resolves outside the project.",
      }),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("an output directory that overlaps a source directory is diagnosed", async () => {
  const directory = await project("paths:\n  output: content\n");
  try {
    const { build, summary } = runtime();
    expect((await build({ directory })).ok).toBe(false);
    expect((await summary()).diagnostics).toContainEqual(
      expect.objectContaining({ code: "OVERLAPPING_LOCATIONS", source: join(directory, "content") }),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("inspection answers a missing target without publishing anything", async () => {
  const directory = await project();
  try {
    const { inspect } = runtime();
    expect(await inspect({ directory, target: "/nowhere/" })).toMatchObject({
      ok: false,
      error: { kind: "domain", value: "INSPECTION_TARGET_NOT_FOUND" },
    });
    await expect(readdir(join(directory, "dist"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the summary of an application that has built nothing is empty", async () => {
  expect(await runtime().summary()).toMatchObject({ pages: 0, files: 0, diagnostics: [] });
});

test("command composition admits only captured words recognized by the Syncpress grammar", async () => {
  const interpret = (arguments_: string[]) => createSyncpressRuntime().gateway.invoke("/cli/interpret", { arguments: arguments_ });
  expect(await interpret(["build", "./site", "out"])).toEqual({
    ok: true,
    value: { words: ["build", "./site", "out"] },
  });
  expect(await interpret(["dev", "--port", "8080"])).toEqual({
    ok: true,
    value: { words: ["dev", "--port", "8080"] },
  });
  expect(await interpret(["unknown"])).toEqual({
    ok: false,
    error: { kind: "domain", value: "INVALID_USAGE" },
  });
});
