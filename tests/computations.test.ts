import { expect, test } from "bun:test";
import { computations } from "../src/concepts.ts";
import {
  formatSyncpressBuildReport,
  formatSyncpressInspectionReport,
  formatSyncpressServerReport,
  parseSyncpressCommand,
  recognizeSyncpressCommand,
  syncpressSessionComputations,
  SYNCPRESS_MISUSE,
  SYNCPRESS_USAGE,
} from "../src/compositions/command-line.ts";
import {
  absoluteReferenceAddress,
  absoluteReferenceOutputPath,
  absoluteReferencePath,
  projectAbsoluteSiteUrl,
  projectSiteUrl,
  prospectiveLocalReferenceAddress,
  selectPageRendering,
  syncpressComputations,
} from "../src/compositions/computations.ts";

test("the concept set registers every named pure computation", () => {
  expect(Object.keys(computations)).toEqual(Object.keys(syncpressComputations));
  for (const [name, fn] of Object.entries(syncpressComputations)) {
    expect(computations[name as keyof typeof computations]).toMatchObject({ computationName: name, fn });
  }
});

test("Syncpress command policy is an application computation", () => {
  expect(parseSyncpressCommand([])).toMatchObject({ name: "help", directory: "." });
  expect(parseSyncpressCommand(["-h"])).toMatchObject({ name: "help" });
  expect(parseSyncpressCommand(["help"])).toMatchObject({ name: "help" });
  expect(parseSyncpressCommand(["build", "./site", "out"])).toEqual({
    name: "build",
    directory: "./site",
    destination: "out",
    target: null,
    port: null,
  });
  expect(parseSyncpressCommand(["build", "--watch"])).toMatchObject({ name: "watch", directory: "." });
  expect(parseSyncpressCommand(["build", "./site", "--watch", "out"])).toMatchObject({
    name: "watch",
    directory: "./site",
    destination: "out",
  });
  expect(parseSyncpressCommand(["dev", "--port", "8080"])).toMatchObject({ name: "develop", port: 8080 });
  expect(parseSyncpressCommand(["dev", "./site", "--port", "8081"])).toMatchObject({
    name: "develop",
    directory: "./site",
    port: 8081,
  });
  expect(parseSyncpressCommand(["dev", "--port", "3000", ".", "--port", "8082"])).toMatchObject({
    name: "develop",
    directory: ".",
    port: 8082,
  });
  expect(parseSyncpressCommand(["dev"])).toMatchObject({ name: "develop", port: 3000 });
  expect(parseSyncpressCommand(["inspect", "/posts/first/", "./site"])).toMatchObject({
    name: "inspect",
    target: "/posts/first/",
    directory: "./site",
  });

  for (const words of [
    ["build", "a", "b", "c"],
    ["publish"],
    ["inspect"],
    ["dev", "--port", "0"],
    ["dev", "--port", "70000"],
    ["dev", "--port", "eight"],
    ["dev", "--unknown"],
    ["build", "--unknown"],
    ["--help", "extra"],
  ]) expect(parseSyncpressCommand(words)).toBeUndefined();

  expect(SYNCPRESS_MISUSE).toBe(`Invalid usage.\n\n${SYNCPRESS_USAGE}`);
  expect(recognizeSyncpressCommand(["build", "./site", "out"])).toEqual({
    name: "build",
    operands: ["./site", "out"],
  });
  expect(recognizeSyncpressCommand(["dev", "./site", "--port", "8080"])).toEqual({
    name: "develop",
    operands: ["./site", "8080"],
  });
});

test("Syncpress reports are pure application wording", () => {
  expect(formatSyncpressBuildReport({ pages: 1, files: 1, written: 0, replaced: 0, kept: 1, removed: 0 }))
    .toBe("Built 1 page from 1 input file (0 written, 0 replaced, 1 kept, 0 removed).");
  expect(formatSyncpressBuildReport({ pages: -1, files: 1, written: 0, replaced: 0, kept: 0, removed: 0 }))
    .toBeUndefined();
  expect(formatSyncpressServerReport("./site", "127.0.0.1", 3000))
    .toBe("Serving ./site at http://127.0.0.1:3000/");
  expect(formatSyncpressServerReport("./site", "::1", 3000)).toBe("Serving ./site at http://[::1]:3000/");
  expect(formatSyncpressServerReport("./site", "127.0.0.1", 0)).toBeUndefined();
  expect(formatSyncpressInspectionReport({ route: "/" })).toBe('{\n  "route": "/"\n}');
});

test("loopback normalization never relies on host name resolution", () => {
  const { normalizeLoopbackHost, syncpressCommandPort } = syncpressSessionComputations;
  expect(normalizeLoopbackHost({ host: "LOCALhost" })).toBe("127.0.0.1");
  expect(normalizeLoopbackHost({ host: "::1" })).toBe("::1");
  expect(normalizeLoopbackHost({ host: "127.4.56.255" })).toBe("127.4.56.255");
  expect(normalizeLoopbackHost({ host: "[::1]" })).toBe("");
  expect(syncpressCommandPort({ words: ["dev"] })).toBe(3000);
  expect(syncpressCommandPort({ words: ["dev", "--port", "65535"] })).toBe(65535);
  expect(syncpressCommandPort({ words: ["build"] })).toBe(0);
});

test("page rendering selection is pure application policy", () => {
  expect(selectPageRendering("post.md", {})).toEqual({ profile: "markdown", template: "page.html" });
  expect(selectPageRendering("about.html", {})).toEqual({ profile: "verbatim", template: "page.html" });
  expect(selectPageRendering("page.txt", { build: { markup: "custom", template: "special.html" } })).toEqual({
    profile: "custom",
    template: "special.html",
  });
  expect(selectPageRendering("post.md", { build: { markup: undefined } })).toMatchObject({ error: "INVALID_PROFILE" });
  expect(selectPageRendering("post.md", { build: { template: undefined } })).toMatchObject({ error: "INVALID_TEMPLATE" });
  expect(selectPageRendering("page.txt", {})).toMatchObject({ error: "UNKNOWN_SOURCE" });
});

test("site URL projection is pure application policy", () => {
  expect(projectSiteUrl("/", "/notes/?print=1#top")).toBe("/notes/?print=1#top");
  expect(projectSiteUrl("/library/", "/notes/?print=1#top")).toBe("/library/notes/?print=1#top");
  expect(projectSiteUrl("/library/", "relative")).toBeUndefined();
  expect(projectAbsoluteSiteUrl("/library/", "https://example.test", "/caf%C3%A9/")).toBe(
    "https://example.test/library/caf%C3%A9/",
  );
  expect(projectAbsoluteSiteUrl("/library/", "https://example.test", "/notes/?print=1")).toBeUndefined();
});

test("reference target projection ignores URL suffixes and distinguishes routes from files", () => {
  expect(absoluteReferencePath("/notes/?print=1#top")).toBe("/notes/");
  expect(absoluteReferenceAddress("/notes/?print=1#top")).toBe("/notes/");
  expect(absoluteReferenceOutputPath("/notes/?print=1#top")).toBe("notes/index.html");
  expect(absoluteReferenceAddress("/notes/index.html")).toBeUndefined();
  expect(absoluteReferenceOutputPath("/notes/index.html#top")).toBe("notes/index.html");
  expect(absoluteReferenceOutputPath("/")).toBe("index.html");
  expect(absoluteReferenceOutputPath("/caf%C3%A9.txt")).toBe("café.txt");
  expect(absoluteReferenceOutputPath("/bad%ZZ")).toBeUndefined();
  expect(absoluteReferencePath("https://example.test/notes/")).toBeUndefined();
});

test("missing local references project to prospective document and asset URLs", () => {
  expect(prospectiveLocalReferenceAddress("guides/start.md", "../reference/config.md?view=all#paths"))
    .toBe("/reference/config/?view=all#paths");
  expect(prospectiveLocalReferenceAddress("guides/start.md", "./files/check.txt#done"))
    .toBe("/guides/files/check.txt#done");
  expect(prospectiveLocalReferenceAddress("index.md", "../outside.md")).toBeUndefined();
  expect(prospectiveLocalReferenceAddress("index.md", "https://example.test/page.md")).toBeUndefined();
});

test("configured feeds name the canonical route of the emitted file", () => {
  expect(syncpressComputations.outputPathAddress({ path: "feeds/index.html" })).toBe("/feeds/");
  expect(syncpressComputations.outputPathAddress({ path: "feed.xml" })).toBe("/feed.xml");
  expect(syncpressComputations.addressOutputPath({ address: "/feeds/" })).toBe("feeds/index.html");
});
