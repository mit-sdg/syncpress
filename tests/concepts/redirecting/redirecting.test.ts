import { expect, test } from "bun:test";
import { RedirectingConcept, RemoveRedirectNotFound } from "@concepts/redirecting/redirecting.ts";
import { redirecting } from "@concepts/redirecting/registry.ts";

test("constructs without arguments and registers the declared refusal", () => {
  expect(RedirectingConcept.length).toBe(0);
  expect(new RedirectingConcept()._all()).toStrictEqual([]);
  expect(redirecting.refusals).toEqual({ REMOVE_REDIRECT_NOT_FOUND: RemoveRedirectNotFound });
});

test("declares stable redirects, rejects cycles and redefinitions, and preserves existing rules", () => {
  const r = new RedirectingConcept();
  const initial = r.declare({ from: "/old/", to: "/guide/" });
  const redirect = initial.redirect!;
  expect(initial).toStrictEqual({ status: "declared", redirect, targetKind: "local", changed: true });
  expect(r.declare({ from: "/legacy/", to: "/old/" }).status).toBe("declared");
  for (const [from, to, code] of [
    ["/guide/", "/legacy/", "REDIRECT_CYCLE"],
    ["/self/", "/self/", "REDIRECT_CYCLE"],
    ["/old/", "/different/", "DUPLICATE_REDIRECT"],
  ]) {
    expect(r.declare({ from, to })).toStrictEqual({ status: "invalid", code, detail: expect.any(String) });
  }
  expect(r.declare({ from: "/old/", to: "/guide/" })).toStrictEqual({ ...initial, changed: false });
  expect(r._redirect({ from: "/old/" })).toStrictEqual([{ redirect, to: "/guide/", targetKind: "local" }]);
  expect(r._byId({ redirect })).toStrictEqual([{ from: "/old/", to: "/guide/", targetKind: "local" }]);
  expect(r.remove({ from: "/old/" })).toStrictEqual({ redirect });
  expect(r._byId({ redirect })).toStrictEqual([]);
  expect(() => r.remove({ from: "/old/" })).toThrow(RemoveRedirectNotFound);
  expect(r.declare({ from: "/old/", to: "/guide/" })).toStrictEqual(initial);
  expect(r.clear()).toStrictEqual({ count: 2 });
  expect(r.clear()).toStrictEqual({ count: 0 });
});

test("accepts percent-encoded controls in canonical redirect sources and local targets", () => {
  const r = new RedirectingConcept();
  expect(r.declare({ from: "/%01/", to: "/target/%01/" })).toStrictEqual({
    status: "declared", redirect: expect.any(String), targetKind: "local", changed: true,
  });
  expect(r._redirect({ from: "/%01/" })).toStrictEqual([
    { redirect: expect.any(String), to: "/target/%01/", targetKind: "local" },
  ]);
});

test("validates both address spaces and orders exact rows by source", () => {
  const r = new RedirectingConcept();
  for (const from of ["old", "//old/", "/a//", "/a/../", "/rawé/", "/index.html", "/caf%c3%a9/", "/a%2Fb", "/a?b"]) {
    expect(r.declare({ from, to: "/" })).toMatchObject({ status: "invalid", code: "INVALID_REDIRECT_SOURCE" });
  }
  for (const to of ["//example.org", "ftp://example.org", "https:example.org", "https:///example.org", "https://example.org/a b", "https://example.org/%G0", "/index.html"]) {
    expect(r.declare({ from: "/", to })).toMatchObject({ status: "invalid", code: "INVALID_REDIRECT_TARGET" });
  }
  const to = "https://example.org/a%20b?x=1#end";
  const first = r.declare({ from: "/z/", to });
  const second = r.declare({ from: "/caf%C3%A9/", to: "/" });
  expect(r._all()).toStrictEqual([
    { redirect: second.redirect!, from: "/caf%C3%A9/", to: "/", targetKind: "local" },
    { redirect: first.redirect!, from: "/z/", to, targetKind: "external" },
  ]);
  expect(r._redirect({ from: "\ud800" })).toStrictEqual([]);
});
