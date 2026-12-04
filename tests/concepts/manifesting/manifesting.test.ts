import { createHash } from "node:crypto";
import { expect, test } from "bun:test";
import {
  AbortAlreadyCommitted, AbortManifestNotOpen, AbortStaleAttempt, BeginManifestNotOpen,
  CommitManifestNotOpen, CommitNotOpen, CommitStaleAttempt, IntendManifestNotOpen,
  IntendStaleAttempt, ManifestingConcept, OpenAlreadySealed, RetractManifestNotOpen,
  SealAttemptsOpen, SealNotOpen,
} from "@concepts/manifesting/manifesting.ts";
import { manifesting } from "@concepts/manifesting/registry.ts";

const entry = { producer: "p", claim: "c", path: "about/index.html", content: "hello", medium: "text/html" };
const digest = createHash("sha256").update(entry.content).digest("hex");

test("constructs idle, exposes lifecycle refusals, and seals terminally", () => {
  expect(ManifestingConcept.length).toBe(0);
  expect(Object.keys(manifesting.refusals ?? {})).toHaveLength(14);
  const m = new ManifestingConcept();
  const producer = "p";
  expect(m._phase()).toStrictEqual({ phase: "IDLE" });
  expect(m._open()).toStrictEqual([]);
  expect(m._openFor({ producer })).toStrictEqual([]);
  expect(m._latestAttempt({ producer })).toStrictEqual([]);
  expect(() => m.beginAttempt({ producer })).toThrow(BeginManifestNotOpen);
  expect(() => m.intend(entry)).toThrow(IntendManifestNotOpen);
  expect(() => m.commitAttempt({ producer, attempt: 1 })).toThrow(CommitManifestNotOpen);
  expect(() => m.abortAttempt({ producer, attempt: 1 })).toThrow(AbortManifestNotOpen);
  expect(() => m.retractProducer({ producer })).toThrow(RetractManifestNotOpen);
  expect(() => m.seal()).toThrow(SealNotOpen);
  expect(m.open()).toStrictEqual({ changed: true });
  expect(m.open()).toStrictEqual({ changed: false });
  expect(m._phase()).toStrictEqual({ phase: "OPEN" });
  expect(m.seal()).toStrictEqual({ count: 0, changed: true });
  expect(m._phase()).toStrictEqual({ phase: "SEALED" });
  expect(m.seal()).toStrictEqual({ count: 0, changed: false });
  expect(() => m.open()).toThrow(OpenAlreadySealed);
  expect(() => m.intend(entry)).toThrow(IntendManifestNotOpen);
});

test("competing claims share identical bytes only; medium selection and query shapes are deterministic", () => {
  const m = new ManifestingConcept();
  m.open();
  const bytes = new TextEncoder().encode("hello");
  const z = m.intend({ ...entry, producer: "z", content: bytes, medium: "last" });
  const c = m.intend(entry);
  const a = m.intend({ ...entry, claim: "a", medium: "first" });
  expect(a).toStrictEqual({ status: "staged", intent: expect.any(String), path: entry.path, digest });
  expect(new Set([z.intent, c.intent, a.intent]).size).toBe(3);
  expect(m.intend({ ...entry, claim: "blocked", content: "different" })).toStrictEqual({
    status: "contested", path: entry.path, code: "PATH_CONTESTED", detail: expect.any(String),
  });
  expect(m.intend({ ...entry, path: "about" })).toMatchObject({ status: "contested", code: "PATH_CONTESTED" });
  bytes[0] = 0;
  const rows = m._entries();
  expect(rows).toStrictEqual([{
    path: entry.path, content: new TextEncoder().encode("hello"), digest, medium: "first",
  }]);
  rows[0]!.content.fill(0);
  expect(m._entries()[0]!.content).toStrictEqual(new TextEncoder().encode("hello"));
  expect(m._intent({ path: entry.path })).toStrictEqual([{ digest, medium: "first" }]);
  expect(m._claim({ ...entry, claim: "c" })).toStrictEqual([{ digest, medium: "text/html" }]);
  expect(m._claim({ ...entry, claim: "missing" })).toStrictEqual([]);
  expect(m._byProducer({ producer: "p" })).toStrictEqual([
    { path: entry.path, claim: "a", digest, medium: "first" },
    { path: entry.path, claim: "c", digest, medium: "text/html" },
  ]);
  expect(m._producers({ path: "about" })).toStrictEqual([{ producer: "p" }, { producer: "z" }]);
  expect(m.seal()).toStrictEqual({ count: 1, changed: true });
});

test("attempts stage atomically, release reservations, and never reset their numbers", () => {
  const m = new ManifestingConcept();
  m.open();
  const producer = "p";
  const original = m.intend(entry);
  expect(() => m.commitAttempt({ producer, attempt: 1 })).toThrow(CommitNotOpen);
  expect(m.beginAttempt({ producer })).toStrictEqual({ producer, attempt: 1 });
  expect(m._openFor({ producer })).toStrictEqual([{ attempt: 1 }]);
  expect(m._latestAttempt({ producer })).toStrictEqual([{ attempt: 1, state: "OPEN" }]);
  expect(() => m.seal()).toThrow(SealAttemptsOpen);
  expect(() => m.intend(entry)).toThrow(IntendStaleAttempt);
  expect(() => m.commitAttempt({ producer, attempt: 0 })).toThrow(CommitStaleAttempt);
  expect(() => m.abortAttempt({ producer, attempt: 0 })).toThrow(AbortStaleAttempt);
  expect(m.intend({ ...entry, path: "about", attempt: 1 }).status).toBe("staged");
  expect(m._intent({ path: "about" })).toStrictEqual([]);
  expect(m._producers({ path: "about/sibling" })).toStrictEqual([{ producer }]);
  expect(m.intend({ ...entry, producer: "other", path: "about/sibling" }).status).toBe("contested");
  expect(m.abortAttempt({ producer, attempt: 1 })).toStrictEqual({ status: "aborted", producer, discarded: 1 });
  expect(m.abortAttempt({ producer, attempt: 1 })).toStrictEqual({ status: "already-closed", producer, discarded: 0 });
  expect(m.commitAttempt({ producer, attempt: 1 })).toStrictEqual({ status: "attempt-closed", producer, dropped: 0 });
  expect(m.intend({ ...entry, path: "/invalid", attempt: 1 })).toStrictEqual({
    status: "attempt-closed", path: "/invalid", code: "ATTEMPT_CLOSED", detail: expect.any(String),
  });
  expect(m._producers({ path: "about/sibling" })).toStrictEqual([]);
  expect(m.beginAttempt({ producer })).toStrictEqual({ producer, attempt: 2 });
  expect(m.intend({ ...entry, path: "about", attempt: 2 }).status).toBe("staged");
  expect(m.beginAttempt({ producer })).toStrictEqual({ producer, attempt: 3 });
  expect(m._producers({ path: "about/sibling" })).toStrictEqual([]);
  expect(() => m.intend({ ...entry, attempt: 2 })).toThrow(IntendStaleAttempt);
  expect(m.intend({ ...entry, path: "about", attempt: 3 }).status).toBe("staged");
  expect(m.commitAttempt({ producer, attempt: 3 })).toStrictEqual({ status: "committed", producer, dropped: 1 });
  expect(m._entries().map(({ path }) => path)).toStrictEqual(["about"]);
  expect(() => m.commitAttempt({ producer, attempt: 3 })).toThrow(CommitNotOpen);
  expect(() => m.abortAttempt({ producer, attempt: 3 })).toThrow(AbortAlreadyCommitted);
  expect(() => m.intend({ ...entry, attempt: 3 })).toThrow(IntendStaleAttempt);
  expect(m.retractProducer({ producer })).toStrictEqual({ producer, count: 1 });
  expect(m._latestAttempt({ producer })).toStrictEqual([{ attempt: 3, state: "ABORTED" }]);
  expect(m.intend(entry)).toStrictEqual(original);
  expect(m.beginAttempt({ producer })).toStrictEqual({ producer, attempt: 4 });
  expect(m.intend({ ...entry, attempt: 4 })).toStrictEqual(original);
  expect(m.retractProducer({ producer })).toStrictEqual({ producer, count: 2 });
  expect(m._entries()).toStrictEqual([]);
});

test("_claim keeps the old exact claim through staging and abort, exposing replacement only at commit", () => {
  const m = new ManifestingConcept();
  m.open();
  const { producer, claim, path, medium } = entry;
  const lookup = { producer, claim, path };
  const old = m.intend(entry);
  const replacement = { ...entry, content: "replacement", medium: "text/plain" };
  const replacementDigest = createHash("sha256").update(replacement.content).digest("hex");
  for (const outcome of ["abort", "commit"] as const) {
    const attempt = m.beginAttempt({ producer });
    expect(m.intend({ ...replacement, ...attempt })).toStrictEqual({
      status: "staged", intent: old.intent, path, digest: replacementDigest,
    });
    expect(m._claim(lookup)).toStrictEqual([{ digest, medium }]);
    if (outcome === "abort") {
      expect(m.abortAttempt(attempt)).toStrictEqual({ status: "aborted", producer, discarded: 1 });
      expect(m._claim(lookup)).toStrictEqual([{ digest, medium }]);
    } else {
      expect(m.commitAttempt(attempt)).toStrictEqual({ status: "committed", producer, dropped: 0 });
      expect(m._claim(lookup)).toStrictEqual([{ digest: replacementDigest, medium: replacement.medium }]);
    }
  }
});

test("reports invalid intent data without reserving paths and orders producers by identity", () => {
  const m = new ManifestingConcept();
  m.open();
  for (const [change, code] of [
    [{ path: "/root" }, "PATH_LEAVES_DESTINATION"],
    [{ path: "../a" }, "PATH_LEAVES_DESTINATION"],
    [{ path: "C:/root" }, "PATH_LEAVES_DESTINATION"],
    [{ path: "a/../b" }, "INVALID_PATH"],
    [{ path: "a//b" }, "INVALID_PATH"],
    [{ path: "de\u0301" }, "INVALID_PATH"],
    [{ path: "x\u0085" }, "INVALID_PATH"],
    [{ content: "\ud800" }, "INVALID_CONTENT"],
    [{ medium: "\ud800" }, "INVALID_MEDIUM"],
  ] as const) {
    const input = { ...entry, ...change };
    expect(m.intend(input)).toStrictEqual({ status: "invalid", path: input.path, code, detail: expect.any(String) });
  }
  expect(m._entries()).toStrictEqual([]);
  for (const path of ["é", "z", "x"]) {
    expect(m.intend({ ...entry, path }).status).toBe("staged");
  }
  expect(m._entries().map(({ path }) => path)).toStrictEqual(["x", "z", "é"]);
  for (const producer of ["é", "z", "a"]) m.beginAttempt({ producer });
  expect(m._open()).toStrictEqual(["a", "z", "é"].map((producer) => ({ producer, attempt: 1 })));
});
