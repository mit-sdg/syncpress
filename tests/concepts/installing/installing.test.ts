import { expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, parse } from "node:path";
import { InstallDestinationNotDirected, InstallingConcept, type Tree } from "@concepts/installing/installing.ts";
import { installing } from "@concepts/installing/registry.ts";

const encoder = new TextEncoder();
const bytes = (value: string) => encoder.encode(value);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

async function fixture(run: (dir: string, destination: string, prefix: string) => Promise<void>) {
  const dir = await mkdtemp(join(await realpath(tmpdir()), "syncpress-installing-"));
  try {
    await run(dir, join(dir, "dist"), join(dir, ".dist.installing-"));
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
}

test("constructs without arguments, gates install, and registers the declared refusals", async () => {
  expect(InstallingConcept.length).toBe(0);
  const i = new InstallingConcept();
  expect(i._destination()).toStrictEqual([]);
  expect(i._observed()).toStrictEqual([]);
  expect(i._installation()).toStrictEqual({ status: "none" });
  await expect(i.install({ entries: [] })).rejects.toBeInstanceOf(InstallDestinationNotDirected);
  expect(i._installation()).toStrictEqual({ status: "none" });
  expect(installing.refusals).toEqual({ INSTALL_DESTINATION_NOT_DIRECTED: InstallDestinationNotDirected });
});

test("directs an absent destination without creating it; invalid directions leave state alone", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    expect(await i.configureDestination({ destination, prefix })).toStrictEqual({ status: "directed", destination, existing: 0 });
    expect(i._destination()).toStrictEqual([{ destination, prefix }]);
    await expect(lstat(destination)).rejects.toMatchObject({ code: "ENOENT" });
    const file = join(dir, "file");
    await writeFile(file, "value");
    for (const input of [
      { destination: file, prefix }, { destination, prefix: destination },
      { destination, prefix: join(destination, "tx-") }, { destination, prefix: "bad\0" },
      { destination: parse(dir).root, prefix }, { destination: "\ud800", prefix },
    ]) {
      expect(await i.configureDestination(input)).toStrictEqual({
        status: "problem", code: "INVALID_DESTINATION", detail: expect.any(String),
      });
      expect(i._destination()).toStrictEqual([{ destination, prefix }]);
    }
    expect(await i.configureDestination({ destination: join(dir, "x".repeat(300)), prefix })).toStrictEqual({
      status: "problem", code: "DESTINATION_UNAVAILABLE", detail: expect.any(String),
    });
    expect(i._observed()).toStrictEqual([]);
  });
});

test("installs a complete tree, copies bytes, and counts additions, changes, keeps, and removals", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    await mkdir(join(destination, "empty"), { recursive: true });
    await writeFile(join(destination, "keep"), "same");
    await writeFile(join(destination, "replace"), "before");
    await writeFile(join(destination, "remove"), "old");
    const external = join(dir, "external");
    await writeFile(external, "private");
    await symlink(external, join(destination, "symlink"));
    expect(await i.configureDestination({ destination, prefix })).toStrictEqual({ status: "directed", destination, existing: 4 });
    expect(i._observed()).toStrictEqual([
      { path: "keep", kind: "file", digest: digest("same") },
      { path: "remove", kind: "file", digest: digest("old") },
      { path: "replace", kind: "file", digest: digest("before") },
      { path: "symlink", kind: "symlink" },
    ]);

    const content = bytes("new");
    const entries = [
      { path: "replace", content: bytes("after") },
      { path: "new/index.html", content },
      { path: "keep", content: bytes("same") },
    ];
    const pending = i.install({ entries });
    content.fill(0);
    const result = await pending;
    expect(result).toStrictEqual({ status: "installed", written: 1, replaced: 1, kept: 1, removed: 2 });
    expect(i._installation()).toStrictEqual(result);
    result.written = 99;
    i._installation().kept = 17;
    expect(i._installation()).toStrictEqual({ status: "installed", written: 1, replaced: 1, kept: 1, removed: 2 });
    expect(await readFile(join(destination, "new", "index.html"), "utf8")).toBe("new");
    expect(await readFile(external, "utf8")).toBe("private");
    expect((await readdir(destination)).sort()).toStrictEqual(["keep", "new", "replace"]);
    expect((await readdir(dir)).sort()).toStrictEqual(["dist", "external"]);
    expect(i._observed()).toStrictEqual([
      { path: "keep", kind: "file", digest: digest("same") },
      { path: "new/index.html", kind: "file", digest: digest("new") },
      { path: "replace", kind: "file", digest: digest("after") },
    ]);
    i._observed()[0]!.digest = "modified";
    expect(i._observed()[0]!.digest).toBe(digest("same"));
    entries[1]!.content = bytes("new");
    expect(await i.install({ entries })).toStrictEqual({ status: "installed", written: 0, replaced: 0, kept: 3, removed: 0 });
    expect(await i.install({ entries: [] })).toStrictEqual({ status: "installed", written: 0, replaced: 0, kept: 0, removed: 3 });
    expect(await readdir(destination)).toStrictEqual([]);
  });
});

test("rejects invalid trees and failed host preparations without touching the prior tree or observed state", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    await mkdir(destination);
    await writeFile(join(destination, "prior"), "old");
    await i.configureDestination({ destination, prefix });
    const before = i._observed();
    const file = { path: "a", content: bytes("test") };
    const invalidTrees: Tree[] = [
      Array(1), [file, file], [file, { ...file, path: "a/b" }],
      ...["", ".", "/", "../escape", "a//b", "a\\b", "a\0b", "e\u0301", "x\u007f", "x\u0085"].map((path) => [{ ...file, path }]),
      [{ ...file, content: "not bytes" } as unknown as Tree[number]],
    ];
    for (const entries of invalidTrees) {
      const failed = await i.install({ entries });
      expect(failed).toStrictEqual({ status: "failed", code: "INSTALL_INVALID_TREE", detail: expect.any(String) });
      expect(i._installation()).toStrictEqual(failed);
    }
    expect(await i.install({ entries: [{ ...file, path: "x".repeat(300) }] })).toMatchObject({ status: "failed", code: "INSTALLATION_FAILED" });
    expect(i._observed()).toStrictEqual(before);
    expect(await readFile(join(destination, "prior"), "utf8")).toBe("old");
    expect(await readdir(dir)).toStrictEqual(["dist"]);
    const installed = await i.install({ entries: [file] });
    expect(installed).toStrictEqual({ status: "installed", written: 1, replaced: 0, kept: 0, removed: 1 });
    expect(i._installation()).toStrictEqual(installed);
  });
});

test("restores the prior destination when the final host rename fails", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    await mkdir(destination);
    await writeFile(join(destination, "prior"), "old");
    await i.configureDestination({ destination, prefix });
    const before = i._observed();
    const rename = fs.rename;
    let faultInjected = false;
    const failFinalRename = spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (to === destination && typeof from === "string" && basename(from) === "next") {
        faultInjected = true;
        throw new Error("Injected failure installing the prepared tree");
      }
      return rename(from, to);
    });
    try {
      const failed = await i.install({ entries: [{ path: "new", content: bytes("new") }] });
      expect(failed).toStrictEqual({ status: "failed", code: "INSTALLATION_FAILED", detail: expect.any(String) });
      expect(i._installation()).toStrictEqual(failed);
      expect(faultInjected).toBe(true);
    } finally {
      failFinalRename.mockRestore();
    }
    expect(i._observed()).toStrictEqual(before);
    expect(await readdir(dir)).toStrictEqual(["dist"]);
    expect(await readdir(destination)).toStrictEqual(["prior"]);
    expect(await readFile(join(destination, "prior"), "utf8")).toBe("old");
  });
});

test("restores a destination that changes after it is moved aside without advancing observed", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    await mkdir(destination);
    await writeFile(join(destination, "prior"), "old");
    await i.configureDestination({ destination, prefix });
    const before = i._observed();
    const rename = fs.rename;
    const swap = spyOn(fs, "rename").mockImplementation(async (from, to) => {
      await rename(from, to);
      if (from === destination && typeof to === "string" && basename(to) === "previous") {
        // Same size, different bytes: this must still invalidate the snapshot.
        await writeFile(join(to, "prior"), "new");
      }
    });
    try {
      const failed = await i.install({ entries: [{ path: "replacement", content: bytes("staged") }] });
      expect(failed).toStrictEqual({ status: "failed", code: "SNAPSHOT_MISMATCH", detail: expect.any(String) });
      expect(i._installation()).toStrictEqual(failed);
    } finally {
      swap.mockRestore();
    }
    expect(i._observed()).toStrictEqual(before);
    expect(await readdir(dir)).toStrictEqual(["dist"]);
    expect(await readdir(destination)).toStrictEqual(["prior"]);
    expect(await readFile(join(destination, "prior"), "utf8")).toBe("new");
  });
});

test("preserves the prior tree in the transaction directory when restoration fails", async () => {
  await fixture(async (dir, destination, prefix) => {
    const i = new InstallingConcept();
    await mkdir(destination);
    await writeFile(join(destination, "prior"), "old");
    await i.configureDestination({ destination, prefix });
    const before = i._observed();
    const rename = fs.rename;
    const failedRenames: string[] = [];
    const swap = spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (to === destination && typeof from === "string" && ["next", "previous"].includes(basename(from))) {
        failedRenames.push(basename(from));
        throw new Error(`Injected failure moving ${basename(from)}`);
      }
      return rename(from, to);
    });
    try {
      const failed = await i.install({ entries: [{ path: "replacement", content: bytes("staged") }] });
      expect(failed).toStrictEqual({ status: "failed", code: "RESTORATION_FAILED", detail: expect.any(String) });
      expect(i._installation()).toStrictEqual(failed);
    } finally {
      swap.mockRestore();
    }
    expect(failedRenames).toEqual(["next", "previous"]);
    expect(i._observed()).toStrictEqual(before);
    await expect(lstat(destination)).rejects.toMatchObject({ code: "ENOENT" });
    const transactions = await readdir(dir);
    expect(transactions).toHaveLength(1);
    expect(transactions[0]!.startsWith(basename(prefix))).toBe(true);
    const recoverable = join(dir, transactions[0]!, "previous");
    expect(await readdir(recoverable)).toStrictEqual(["prior"]);
    expect(await readFile(join(recoverable, "prior"), "utf8")).toBe("old");
  });
});

test("serializes concurrent installs FIFO and rejects a stale snapshot", async () => {
  await fixture(async (dir, destination, prefix) => {
    const first = new InstallingConcept();
    const second = new InstallingConcept();
    await Promise.all([first.configureDestination({ destination, prefix }), second.configureDestination({ destination, prefix })]);
    const a = first.install({ entries: [{ path: "first", content: bytes("one") }] });
    const b = second.install({ entries: [{ path: "second", content: bytes("two") }] });
    const [firstOutcome, secondOutcome] = await Promise.all([a, b]);
    expect(firstOutcome).toStrictEqual({ status: "installed", written: 1, replaced: 0, kept: 0, removed: 0 });
    expect(secondOutcome).toStrictEqual({ status: "failed", code: "SNAPSHOT_MISMATCH", detail: expect.any(String) });
    expect(second._installation()).toStrictEqual(secondOutcome);
    expect(second._observed()).toStrictEqual([]);
    expect(await readdir(dir)).toStrictEqual(["dist"]);
    expect(await readdir(destination)).toStrictEqual(["first"]);
    expect(await readFile(join(destination, "first"), "utf8")).toBe("one");

    await second.configureDestination({ destination, prefix });
    expect(second._installation()).toStrictEqual(secondOutcome);
    expect(await second.install({ entries: [{ path: "second", content: bytes("two") }] }))
      .toStrictEqual({ status: "installed", written: 1, replaced: 0, kept: 0, removed: 1 });
    expect(await readdir(destination)).toStrictEqual(["second"]);
  });
});
