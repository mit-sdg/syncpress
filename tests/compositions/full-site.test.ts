import { expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import sharp from "sharp";
import { buildSite, inspectSite, runCli, serveSite, watchSite } from "@syncpress/syncpress";
import type { SitePolicy } from "../../types/index.d.ts";

const exampleDirectory = resolve(import.meta.dir, "../../example");
const goldenPath = resolve(import.meta.dir, "../golden/example-site.json");

type Golden = { files: Record<string, string> };

/** Every test here builds the complete example site at least once, which outlasts the default timeout. */
const BUILD_TEST_TIMEOUT_MS = 30_000;

async function copyExample(destination: string): Promise<void> {
  await cp(exampleDirectory, destination, {
    recursive: true,
    filter(source) {
      const path = relative(exampleDirectory, source);
      return path !== "dist" && !path.startsWith(`dist${sep}`) &&
        path !== "node_modules" && !path.startsWith(`node_modules${sep}`);
    },
  });
}

async function outputDigests(directory: string, prefix = ""): Promise<Record<string, string>> {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files: Record<string, string> = {};

  for (const entry of entries) {
    const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    const location = join(directory, entry.name);
    if (entry.isDirectory()) {
      Object.assign(files, await outputDigests(location, path));
      continue;
    }
    if (!entry.isFile()) throw new Error(`Expected a regular output file at ${path}`);
    const content = await readFile(location);
    files[path] = createHash("sha256").update(content).digest("hex");
  }

  return files;
}

async function expectGoldenTree(directory: string): Promise<void> {
  const golden = JSON.parse(await readFile(goldenPath, "utf8")) as Golden;
  expect(await outputDigests(directory)).toEqual(golden.files);
}

test("the example site produces its exact deterministic golden tree", async () => {
  const destination = await mkdtemp(join(tmpdir(), "syncpress-example-site-"));

  try {
    await writeFile(join(destination, "obsolete.txt"), "this output must be reconciled away\n");

    const first = await buildSite(exampleDirectory, destination);
    expect(first).toMatchObject({
      pages: 21,
      inputFiles: 38,
      outputDirectory: destination,
      written: 34,
      replaced: 0,
      kept: 0,
      removed: 1,
      diagnostics: [],
    });
    const expectedPolicy = {
      site: { basePath: "/syncpress/", origin: "https://mit-sdg.github.io" },
      paths: { content: "content", templates: "templates", public: "public", assets: "assets", output: "dist" },
      defaults: [{ index: 0, match: "**/*.md", values: { build: { template: "page.html" } } }],
      collections: [{ name: "posts", match: "posts/**/*.md", direction: "desc", sort: "data.date", condition: null }],
      markdown: { extensions: ["tables", "footnotes", "strikethrough", "autolinks"], raw: true, headingIds: true, excerptSeparator: "<!--more-->" },
      images: { widths: [1], formats: ["avif", "webp", "original"] },
      deploy: {
        nojekyll: true, requireNotFound: true, sitemap: true,
        feed: { collection: "posts", path: "feed.xml" },
        redirects: { "/start/": "/guides/getting-started/" },
        pagination: { journal: { collection: "posts", perPage: 1, route: "/journal/:page/", template: "page.html", title: "Field note archive" } },
      },
    } satisfies SitePolicy;
    const { defaults, collections, ...sections } = expectedPolicy;
    expect(first.policy).toMatchObject(sections);
    expect(first.policy.defaults[0]).toMatchObject(defaults[0]!);
    expect(first.policy.collections).toEqual(expect.arrayContaining(collections));
    await expectGoldenTree(destination);

    const index = await readFile(join(destination, "index.html"), "utf8");
    expect(index).toContain('href="/syncpress/guides/getting-started/?from=home#prerequisites"');
    expect(index).toContain('href="/syncpress/posts/second/">Assets follow explicit references</a>');
    expect(index).toContain('<source type="image/webp"');
    expect(index).toContain('src="/syncpress/assets/blue.png?variant=field-note#pixel"');
    expect(index).toContain('class="field-image" data-fixture="responsive" sizes="(min-width: 48rem) 42rem, 100vw"');
    expect(index).toContain('<div class="post-excerpt"><p>The <code>posts</code> collection sorts');
    expect(index).toContain('<link rel="canonical" href="https://mit-sdg.github.io/syncpress/">');
    const legal = await readFile(join(destination, "legal", "index.html"), "utf8");
    expect(legal).toContain("This authored HTML passes through the verbatim profile for Syncpress Documentation.");
    expect(legal).toContain('href="/syncpress/assets/guide.txt?format=text#checklist"');
    expect(await readFile(join(destination, ".nojekyll"), "utf8")).toBe("");
    expect(await readFile(join(destination, "start", "index.html"), "utf8")).toContain('href="/syncpress/guides/getting-started/"');
    expect(await readFile(join(destination, "sitemap.xml"), "utf8")).toContain("https://mit-sdg.github.io/syncpress/journal/1/");
    expect(await readFile(join(destination, "feed.xml"), "utf8")).toContain("Assets follow explicit references");
    expect(await readFile(join(destination, "journal", "1", "index.html"), "utf8")).toContain("Field note archive");
    expect(await readFile(join(destination, "assets", "guide.txt"), "utf8")).toContain("Syncpress Field Guide Checklist");
    expect(await readFile(join(destination, "guides", "getting-started", "index.html"), "utf8")).toContain(
      'href="/syncpress/assets/guide.txt?format=text#checklist"',
    );

    const second = await buildSite(exampleDirectory, destination);
    expect(second).toMatchObject({ written: 0, replaced: 0, kept: 34, removed: 0, diagnostics: [] });
    await expectGoldenTree(destination);
  } finally {
    await rm(destination, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("concurrent builds serialize publication and can retry a stale destination snapshot", async () => {
  const destination = await mkdtemp(join(tmpdir(), "syncpress-concurrent-site-"));
  try {
    const results = await Promise.allSettled([
      buildSite(exampleDirectory, destination),
      buildSite(exampleDirectory, destination),
    ]);
    // An invocation that inspected the directory after the first swap can keep
    // every file. If it inspected before the swap, it must not use that snapshot.
    const completed = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    expect(completed.filter(({ written }) => written === 34)).toHaveLength(1);
    for (const result of results) {
      if (result.status === "rejected") {
        expect(String(result.reason)).toContain("INSTALLATION_FAILED");
        expect(String(result.reason)).toContain("SNAPSHOT_MISMATCH");
      } else {
        expect(result.value.outputDirectory).toBe(destination);
        expect(result.value.written + result.value.kept).toBe(34);
      }
    }
    await expect(buildSite(exampleDirectory, destination)).resolves.toMatchObject({ written: 0, replaced: 0, kept: 34, removed: 0 });
    await expectGoldenTree(destination);
  } finally {
    await rm(destination, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("renders without an origin and does not invent a canonical URL", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-no-origin-site-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    const configuration = await readFile(configurationPath, "utf8");
    await writeFile(
      configurationPath,
      configuration
        .replace("  origin: https://mit-sdg.github.io\n", "")
        .replace("  sitemap: true\n", "  sitemap: false\n")
        .replace(
          "  feed:\n    collection: posts\n    path: feed.xml\n    title: Syncpress Field Notes\n    description: Implementation notes from the Syncpress example project.\n",
          "",
        ),
    );

    const result = await buildSite(project);
    expect(result).toMatchObject({
      pages: 21,
      diagnostics: [{
        severity: "warning",
        code: "MISSING_OUTPUT_REFERENCE",
        source: "/feed.xml",
      }],
    });
    const index = await readFile(join(project, "dist", "index.html"), "utf8");
    expect(index).toContain("Source file: <code>index.md</code>");
    expect(index).not.toContain('<link rel="canonical"');
    expect(index).not.toContain("https://mit-sdg.github.io");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("collection cards preserve conditions, optional excerpts, and missing sort keys", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-collection-cards-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(
      configurationPath,
      (await readFile(configurationPath, "utf8")).replace(
        "markdown:\n",
        "  mixedDates:\n    match: \"**/*.md\"\n    sort:\n      by: data.date\n      order: desc\nmarkdown:\n",
      ),
    );
    const indexPath = join(project, "content", "index.md");
    await writeFile(
      indexPath,
      `${await readFile(indexPath, "utf8")}\n<div id="equals">{% for card in collections.featured %}{{ card.source.path }}|{% endfor %}</div>\n<div id="contains">{% for card in collections.siteBuilding %}{{ card.source.path }}|{% endfor %}</div>\n<div id="exists">{% for card in collections.documented %}{{ card.source.path }}|{% endfor %}</div>\n<div id="mixed-dates">{% for card in collections.mixedDates %}{{ card.source.path }}|{% endfor %}</div>\n{% for card in collections.featured %}<div data-card="{{ card.source.path }}" data-excerpt="{% if card.excerpt == nil %}null{% else %}present{% endif %}">{{ card.excerpt }}</div>{% endfor %}\n`,
    );

    await buildSite(project);
    const index = await readFile(join(project, "dist", "index.html"), "utf8");
    expect(index).toContain(
      '<div id="equals">posts/second.md|guides/getting-started.md|about.md|posts/first.md|posts/why-a-sync-engine.md|</div>',
    );
    expect(index).toContain(
      '<div id="contains">guides/getting-started.md|index.md|reference/collections.md|reference/operations.md|reference/configuration.md|reference/content-routing.md|about.md|reference/templates.md|reference/programmatic-api.md|reference/assets.md|posts/first.md|reference/index.md|posts/why-a-sync-engine.md|</div>',
    );
    expect(index).toContain(
      '<div id="exists">posts/second.md|guides/getting-started.md|index.md|reference/collections.md|reference/operations.md|reference/configuration.md|reference/content-routing.md|about.md|reference/templates.md|reference/programmatic-api.md|reference/assets.md|posts/first.md|internals/reactions.md|reference/index.md|posts/why-a-sync-engine.md|</div>',
    );
    expect(index).toContain(
      '<div id="mixed-dates">posts/why-a-sync-engine.md|posts/second.md|posts/first.md|about.md|guides/getting-started.md|index.md|internals/reactions.md|reference/assets.md|reference/collections.md|reference/configuration.md|reference/content-routing.md|reference/index.md|reference/operations.md|reference/programmatic-api.md|reference/templates.md|</div>',
    );
    expect(index).toContain('<div data-card="about.md" data-excerpt="null"></div>');
    expect(index).toContain(
      '<div data-card="posts/second.md" data-excerpt="present"><p>The <code>posts</code> collection sorts',
    );
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("uses paths.output when no explicit destination is supplied", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-default-output-"));

  try {
    await copyExample(project);
    const result = await buildSite(project);
    expect(result).toMatchObject({ pages: 21, written: 34, diagnostics: [] });
    expect(await readFile(join(project, "dist", "index.html"), "utf8")).toContain("Syncpress Documentation");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("rejects a configured output symlink that escapes the project", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-output-link-site-"));
  const outside = await mkdtemp(join(tmpdir(), "syncpress-output-link-target-"));

  try {
    await copyExample(project);
    await symlink(outside, join(project, "dist"));

    await expect(buildSite(project)).rejects.toThrow("OUTSIDE_PROJECT");
  } finally {
    await rm(project, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("generates a feed for a portable output path that is not a route", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-nested-feed-site-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(configurationPath, (await readFile(configurationPath, "utf8")).replace("path: feed.xml", "path: feeds/index.html"));

    await buildSite(project, "dist");
    expect(await readFile(join(destination, "feeds", "index.html"), "utf8")).toContain(
      "https://mit-sdg.github.io/syncpress/feeds/",
    );
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("normalizes XML-invalid feed metadata to well-formed XML text", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-xml-feed-site-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(
      configurationPath,
      (await readFile(configurationPath, "utf8")).replaceAll("title: Syncpress Field Notes", 'title: "\\x01"'),
    );

    await buildSite(project, "dist");
    const feed = await readFile(join(project, "dist", "feed.xml"), "utf8");
    expect(feed).not.toContain("\x01");
    expect(feed).toContain("<title>\uFFFD</title>");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("generates an empty sitemap for an otherwise empty site", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-empty-sitemap-site-"));

  try {
    await Promise.all([
      mkdir(join(project, "content")),
      mkdir(join(project, "templates")),
      mkdir(join(project, "public")),
    ]);
    await writeFile(join(project, "site.yaml"), "site:\n  origin: https://empty.example\ndeploy:\n  sitemap: true\n");

    await buildSite(project);
    expect(await readFile(join(project, "dist", "sitemap.xml"), "utf8")).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n',
    );
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("rejects feed dates that would be invalid or host-timezone dependent", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-invalid-feed-date-site-"));

  try {
    await copyExample(project);
    const post = join(project, "content", "posts", "first.md");
    await writeFile(post, (await readFile(post, "utf8")).replace("date: 2026-07-28", "date: 2026-02-31T12:00:00"));

    await expect(buildSite(project, "dist")).rejects.toThrow("INVALID_FEED_ENTRY");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("generated route collisions retain route diagnostics and finish deployment work", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-deployment-route-collision-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(
      configurationPath,
      (await readFile(configurationPath, "utf8")).replace(
        "/start/: /guides/getting-started/",
        "/posts/first/: /guides/getting-started/",
      ),
    );

    await expect(buildSite(project, "dist")).rejects.toThrow("ADDRESS_TAKEN");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("invalid pagination work diagnoses and terminates without an incomplete queue", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-pagination-template-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(
      configurationPath,
      (await readFile(configurationPath, "utf8")).replace("template: page.html", "template: missing.html"),
    );

    await expect(buildSite(project, "dist")).rejects.toThrow("TEMPLATE_NOT_FOUND");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("reports multiple location-aware configuration errors before staging sources", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-invalid-policy-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await writeFile(
      join(project, "site.yaml"),
      [
        "site:",
        "  basePath: not-a-route",
        "paths:",
        "  output: ../outside",
        "deploy:",
        "  nojekyll: yes",
        "  sitemap: true",
      ].join("\n"),
    );
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "keep this file\n");

    await expect(buildSite(project)).rejects.toThrow("INVALID_FIELD site.yaml:4");
    await expect(buildSite(project)).rejects.toThrow("MISSING_DEPENDENCY site.yaml:7");
    expect(await readFile(join(destination, "previous.txt"), "utf8")).toBe("keep this file\n");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("rejects a non-UTF-8 configuration without waiting for endpoint timeout", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-binary-policy-"));
  try {
    await copyExample(project);
    await writeFile(join(project, "site.yaml"), new Uint8Array([0xff]));
    await expect(buildSite(project)).rejects.toThrow("INVALID_TEXT");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("reports a missing rendering profile after clearing prior diagnostics", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-missing-profile-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    await writeFile(
      configurationPath,
      (await readFile(configurationPath, "utf8")).replace("markup: markdown", "markup: missing"),
    );
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "keep this file\n");

    await expect(buildSite(project, "dist")).rejects.toThrow("PROFILE_NOT_FOUND");
    expect(await readFile(join(destination, "previous.txt"), "utf8")).toBe("keep this file\n");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("inspect reports route ownership, template provenance, collection membership, and dependencies", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-inspect-site-"));
  try {
    await copyExample(project);
    const report = await inspectSite(project, "/posts/first/");

    expect(report).toMatchObject({
      route: "/posts/first/",
      source: { path: "posts/first.md" },
      template: { name: "post.html" },
      rendering: {
        attempt: expect.any(Number),
        state: "COMMITTED",
        body: expect.any(String),
        layout: expect.any(String),
      },
    });
    expect(report.memberships).toContainEqual(expect.objectContaining({ name: "posts", index: 2 }));
    expect(report.renderings).toEqual([
      expect.objectContaining({ conversion: expect.any(String), profile: expect.any(String), digest: expect.any(String) }),
    ]);
    expect(report.dependencies.inputs).toContainEqual(expect.objectContaining({ input: expect.stringContaining("posts/first.md") }));
    expect(report.outputs).toContainEqual(expect.objectContaining({ path: "posts/first/index.html" }));

    const redirect = await inspectSite(project, "/start/");
    expect(redirect.template).toBeUndefined();
    expect(redirect.rendering).toBeUndefined();
    await expect(lstat(join(project, "dist"))).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("the development server serves reconciled output with a live-reload client", async () => {
  const destination = await mkdtemp(join(tmpdir(), "syncpress-dev-server-"));
  const outside = await mkdtemp(join(tmpdir(), "syncpress-dev-server-outside-"));
  const server = await serveSite(exampleDirectory, destination, { port: 0 });

  try {
    const response = await fetch(`http://${server.host}:${server.port}/`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("/__syncpress/live-reload");
    expect(html).toContain("https://mit-sdg.github.io/syncpress/");
    expect((await fetch(`http://${server.host}:${server.port}/missing`)).status).toBe(404);
    await writeFile(join(outside, "secret.txt"), "not public\n");
    await symlink(outside, join(destination, "escape"));
    expect((await fetch(`http://${server.host}:${server.port}/escape/secret.txt`)).status).toBe(403);
  } finally {
    await server.close();
    await rm(destination, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("the development server announces both unchanged and changed successful installations", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-dev-reload-site-"));
  const destination = await mkdtemp(join(tmpdir(), "syncpress-dev-reload-output-"));
  let server: Awaited<ReturnType<typeof serveSite>> | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

  try {
    await copyExample(project);
    server = await serveSite(project, destination, { port: 0 });
    const listening = await fetch(`http://${server.host}:${server.port}/__syncpress/live-reload`);
    reader = listening.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("retry: 1000\n\n");

    // The project watch sees this file, but it is not one of the configured site inputs.
    await writeFile(join(project, "editor-note.tmp"), "not a site input\n");
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: reload\n\n");
    const about = join(project, "content", "about.md");
    await writeFile(about, (await readFile(about, "utf8")).replace("Design overview", "Updated design overview"));

    expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: reload\n\n");
    const duplicate = reader.read().then(() => true);
    expect(await Promise.race([duplicate, Bun.sleep(500).then(() => false)])).toBe(false);
  } finally {
    await reader?.cancel();
    await server?.close();
    await rm(project, { recursive: true, force: true });
    await rm(destination, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("watch ignores its own reconciliation transactions", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-watch-site-"));
  let builds = 0;
  let nextBuild: (() => void) | undefined;
  const rebuilt = new Promise<void>((resolveRebuilt) => {
    nextBuild = resolveRebuilt;
  });
  const outputs: string[] = [];

  try {
    await copyExample(project);
    await mkdir(join(project, "build-output"));
    await symlink("build-output", join(project, "dist"));
    const watcher = await watchSite(project, "dist", {
      onBuild(_result, outputDirectory) {
        outputs.push(outputDirectory);
        builds += 1;
        if (builds === 2) nextBuild?.();
      },
    });
    try {
      const about = join(project, "content", "about.md");
      await writeFile(about, `${await readFile(about, "utf8")}\n`);
      await Promise.race([
        rebuilt,
        Bun.sleep(5_000).then(() => Promise.reject(new Error("Watch rebuild did not complete."))),
      ]);
      await Bun.sleep(250);
      expect(builds).toBe(2);
      expect(outputs).toEqual([join(project, "build-output"), join(project, "build-output")]);
    } finally {
      await watcher.close();
    }
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("watch keeps its initial output and exclusions when configured output changes", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-watch-output-"));
  let builds = 0;
  let resolveRebuilt: (() => void) | undefined;
  const rebuilt = new Promise<void>((resolve) => {
    resolveRebuilt = resolve;
  });
  const outputs: string[] = [];

  try {
    await copyExample(project);
    const watcher = await watchSite(project, undefined, {
      onBuild(_result, outputDirectory) {
        outputs.push(outputDirectory);
        builds += 1;
        if (builds === 2) resolveRebuilt?.();
      },
    });
    try {
      const configuration = join(project, "site.yaml");
      await writeFile(configuration, (await readFile(configuration, "utf8")).replace("output: dist", "output: public-dist"));
      await Promise.race([
        rebuilt,
        Bun.sleep(5_000).then(() => Promise.reject(new Error("Watch rebuild did not complete."))),
      ]);
      await Bun.sleep(250);
      expect(builds).toBe(2);
      expect(outputs).toEqual([join(project, "dist"), join(project, "dist")]);
    } finally {
      await watcher.close();
    }
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("a missing local reference warns, remains linked, and does not block publication", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-missing-reference-site-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await writeFile(join(project, "content", "index.md"), "---\ntitle: Broken\n---\n[Missing](./assets/nope.txt)\n");
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "replace this tree\n");

    const result = await buildSite(project, "dist");
    expect(result.diagnostics).toEqual([{
      severity: "warning",
      code: "MISSING_OUTPUT_REFERENCE",
      message: "No generated route or output file matches this reference.",
      source: "/assets/nope.txt",
      line: undefined,
      column: undefined,
    }]);
    expect(await readFile(join(destination, "index.html"), "utf8")).toContain('href="/syncpress/assets/nope.txt"');
    expect(await lstat(join(destination, "previous.txt")).catch(() => undefined)).toBeUndefined();
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("the build command prints successful-build warnings", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-warning-command-site-"));
  const errors: string[] = [];
  const output: string[] = [];
  const originalError = console.error;
  const originalLog = console.log;

  try {
    await copyExample(project);
    await writeFile(join(project, "content", "index.md"), "---\ntitle: Broken\n---\n[Missing](./missing.md)\n");
    console.error = (...values: unknown[]) => errors.push(values.map(String).join(" "));
    console.log = (...values: unknown[]) => output.push(values.map(String).join(" "));

    await runCli(["build", project, "dist"]);

    expect(errors).toEqual([
      "WARNING MISSING_OUTPUT_REFERENCE /missing/: No generated route or output file matches this reference.",
    ]);
    expect(output).toEqual(["Built 21 pages from 38 input files (30 written, 0 replaced, 0 kept, 0 removed)."]);
  } finally {
    console.error = originalError;
    console.log = originalLog;
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("missing absolute references warn once after all generated and public outputs exist", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-absolute-reference-site-"));

  try {
    await copyExample(project);
    const indexPath = join(project, "content", "index.md");
    await writeFile(indexPath, `${await readFile(indexPath, "utf8")}\n[First](/not-produced/?one=1) [Second](/not-produced/#two) [Relative](./not-produced.md)\n[Feed](/feed.xml) [Generated index](/journal/1/index.html) [Public](/styles.css) [External](https://example.test/missing) [Here](#top)\n`);

    const result = await buildSite(project, "dist");
    expect(result.diagnostics).toEqual([{
      severity: "warning",
      code: "MISSING_OUTPUT_REFERENCE",
      message: "No generated route or output file matches this reference.",
      source: "/not-produced/",
      line: undefined,
      column: undefined,
    }]);
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("malformed front matter blocks publication without replacing prior output", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-malformed-site-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await writeFile(join(project, "content", "about.md"), "---\ntitle: Unclosed\n");
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "keep this file\n");

    await expect(buildSite(project, "dist")).rejects.toThrow("MALFORMED_ATTRIBUTES");
    expect(await readFile(join(destination, "previous.txt"), "utf8")).toBe("keep this file\n");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("body Liquid failures report their original source coordinate after front matter", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-located-liquid-site-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await writeFile(join(project, "content", "index.md"), "---\ntitle: Broken\n---\n{{ missing.value }}\n");
    await mkdir(destination);
    await writeFile(join(destination, "previous.txt"), "keep this file\n");

    await expect(buildSite(project, "dist")).rejects.toThrow(
      'Could not build the site: one or more errors were diagnosed\n\nDiagnostics:\n' +
      'ERROR UNDEFINED_VARIABLE index.md:4:4: This Liquid template reads a context value that is not defined. Missing: "missing".',
    );
    expect(await readFile(join(destination, "previous.txt"), "utf8")).toBe("keep this file\n");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("repeated pagination template failures aggregate without late-answer warnings", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-pagination-template-failure-"));
  const warnings = spyOn(console, "warn").mockImplementation(() => {});

  try {
    await copyExample(project);
    const template = join(project, "templates", "page.html");
    await writeFile(template, `${await readFile(template, "utf8")}\n{% if pagination %}{{ missing.value }}{% endif %}\n`);

    await expect(buildSite(project, "dist")).rejects.toThrow(
      'ERROR UNDEFINED_VARIABLE page.html:59:23: This Liquid template reads a context value that is not defined. Missing: "missing".',
    );
    expect(warnings).not.toHaveBeenCalled();
  } finally {
    warnings.mockRestore();
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("a link to an unpublished document warns without copying the document as an asset", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-unpublished-site-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    const indexPath = join(project, "content", "index.md");
    await writeFile(indexPath, `${await readFile(indexPath, "utf8")}\n[Hidden draft](./drafts/hidden.md)\n`);

    const result = await buildSite(project, "dist");
    expect(result.diagnostics).toEqual([{
      severity: "warning",
      code: "MISSING_OUTPUT_REFERENCE",
      message: "No generated route or output file matches this reference.",
      source: "/drafts/hidden/",
      line: undefined,
      column: undefined,
    }]);
    expect(await readFile(join(destination, "index.html"), "utf8")).toContain('href="/syncpress/drafts/hidden/"');
    expect(await lstat(join(destination, "drafts", "hidden", "index.html")).catch(() => undefined)).toBeUndefined();
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("local assets with the same filename retain their content-relative paths", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-asset-paths-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await mkdir(join(project, "content", "one"));
    await mkdir(join(project, "content", "two"));
    await writeFile(join(project, "content", "one", "shared.txt"), "first\n");
    await writeFile(join(project, "content", "two", "shared.txt"), "second\n");
    const indexPath = join(project, "content", "index.md");
    await writeFile(indexPath, `${await readFile(indexPath, "utf8")}\n[First](./one/shared.txt) [Second](./two/shared.txt)\n`);

    await buildSite(project, "dist");

    expect(await readFile(join(destination, "one", "shared.txt"), "utf8")).toBe("first\n");
    expect(await readFile(join(destination, "two", "shared.txt"), "utf8")).toBe("second\n");
    const index = await readFile(join(destination, "index.html"), "utf8");
    expect(index).toContain('href="/syncpress/one/shared.txt"');
    expect(index).toContain('href="/syncpress/two/shared.txt"');
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("raster images with the same filename retain distinct fallbacks", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-image-paths-"));
  const destination = join(project, "dist");

  try {
    await copyExample(project);
    await mkdir(join(project, "content", "one"));
    await mkdir(join(project, "content", "two"));
    const original = await readFile(join(project, "content", "assets", "blue.png"));
    const altered = await sharp(original).negate().png().toBuffer();
    await writeFile(join(project, "content", "one", "shared.png"), original);
    await writeFile(join(project, "content", "two", "shared.png"), altered);
    const indexPath = join(project, "content", "index.md");
    await writeFile(indexPath, `${await readFile(indexPath, "utf8")}\n![First image](./one/shared.png) ![Second image](./two/shared.png)\n`);

    await buildSite(project, "dist");

    expect(await readFile(join(destination, "one", "shared.png"))).toEqual(original);
    expect(await readFile(join(destination, "two", "shared.png"))).toEqual(altered);
    const index = await readFile(join(destination, "index.html"), "utf8");
    expect(index).toContain('src="/syncpress/one/shared.png"');
    expect(index).toContain('src="/syncpress/two/shared.png"');
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("an invalid asset output prefix fails before source staging", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-invalid-assets-site-"));

  try {
    await copyExample(project);
    const configurationPath = join(project, "site.yaml");
    const configuration = await readFile(configurationPath, "utf8");
    await writeFile(configurationPath, configuration.replace("assets: assets", "assets: ../outside"));

    await expect(buildSite(project, "dist")).rejects.toThrow("Expected a configuration value of type relativePath");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("template names retain their templates-root-relative paths", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-template-path-site-"));

  try {
    await copyExample(project);
    await writeFile(join(project, "templates", "includes", "page.html"), "<p>distinct partial</p>");

    await expect(buildSite(project, "dist")).resolves.toMatchObject({ diagnostics: [] });
  } finally {
    await rm(project, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);

test("a configured root cannot escape through an intermediate symbolic link", async () => {
  const project = await mkdtemp(join(tmpdir(), "syncpress-linked-root-site-"));
  const outside = await mkdtemp(join(tmpdir(), "syncpress-outside-root-"));

  try {
    await copyExample(project);
    await mkdir(join(outside, "content"));
    await writeFile(join(outside, "content", "index.md"), "# Outside\n");
    await symlink(outside, join(project, "linked"));

    const configurationPath = join(project, "site.yaml");
    const configuration = await readFile(configurationPath, "utf8");
    await writeFile(configurationPath, configuration.replace("content: content", "content: linked/content"));

    await expect(buildSite(project, "dist")).rejects.toThrow("OUTSIDE_PROJECT");
  } finally {
    await rm(project, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
}, BUILD_TEST_TIMEOUT_MS);
