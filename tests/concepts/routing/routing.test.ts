import { expect, test } from "bun:test";
import { ReleaseNotClaimed, RoutingConcept } from "@concepts/routing/routing.ts";
import { routing as registration } from "@concepts/routing/registry.ts";

test("claims are exclusive, movable, releasable, and stable", () => {
  expect(RoutingConcept.length).toBe(0);
  const routing = new RoutingConcept();
  const first = routing.claim({ owner: "page", address: "/notes/design/" });
  if (first.status !== "claimed" || first.claim === undefined) throw new Error(first.detail);
  expect(first).toEqual({ status: "claimed", address: "/notes/design/", claim: expect.any(String), changed: true });
  expect(routing.claim({ owner: "page", address: first.address })).toEqual({ ...first, changed: false });
  routing.claim({ owner: "other", address: "/other/" });
  expect(routing.claim({ owner: "other", address: first.address })).toEqual({
    status: "taken", address: first.address, holder: "page", code: "ADDRESS_TAKEN",
    detail: "Another owner has already claimed this address.",
  });
  expect(routing._address({ owner: "other" })).toEqual([{ address: "/other/" }]);
  expect(routing._owner({ address: first.address })).toEqual([{ owner: "page" }]);

  expect(routing.claim({ owner: "page", address: "/notes/revised/" })).toEqual({
    status: "claimed", claim: first.claim, address: "/notes/revised/", changed: true,
  });
  expect(routing._owner({ address: first.address })).toEqual([]);
  expect(routing.release({ owner: "page" })).toEqual({ claim: first.claim, address: "/notes/revised/" });
  expect(() => routing.release({ owner: "page" })).toThrow(ReleaseNotClaimed);
  expect(routing._address({ owner: "page" })).toEqual([]);
  expect(routing.claim({ owner: "other", address: "/notes/revised/" })).toMatchObject({ status: "claimed", changed: true });
  expect(routing.claim({ owner: "page", address: "/notes/final/" })).toMatchObject({ status: "claimed", claim: first.claim });
  expect(registration.refusals).toEqual({ RELEASE_NOT_CLAIMED: ReleaseNotClaimed });
});

test("claims accept only canonical unambiguous addresses", () => {
  const routing = new RoutingConcept();
  for (const [index, address] of ["/", "/about/", "/404.html", "/%01/", "/caf%C3%A9/", "/a%20b/%23/", "/!$&'()*+,;=:@-._~/"].entries()) {
    expect(routing.claim({ owner: `valid-${index}`, address })).toMatchObject({ status: "claimed", address, changed: true });
  }

  routing.claim({ owner: "kept", address: "/kept/" });
  for (const address of [
    "", "about/", "//host/path", "/about//", "/./", "/../", "/a%2Fb/", "/a%5Cb/", "/raw café/",
    "/caf%c3%a9/", "/cafe%CC%81/", "/%61/", "/index.html", "/notes/index.html", "/about?x", "/about#x",
  ]) {
    expect(routing.claim({ owner: "kept", address })).toEqual({
      status: "invalid", address, code: "INVALID_ADDRESS", detail: "An address must be a canonical site-absolute path.",
    });
    expect(routing._address({ owner: "kept" })).toEqual([{ address: "/kept/" }]);
    expect(routing._owner({ address })).toEqual([]);
  }
});

test("claim queries are exact, total, and deterministically ordered", () => {
  const ordered = (addresses: string[]) => {
    const routing = new RoutingConcept();
    expect(routing._claims()).toEqual([]);
    expect(routing._owner({ address: "/" })).toEqual([]);
    expect(routing._address({ owner: "unknown" })).toEqual([]);
    for (const address of addresses) routing.claim({ owner: `owner:${address}`, address });
    return routing._claims();
  };
  const addresses = ["/z/", "/", "/b/", "/a/", "/%C3%A9/"];
  expect(ordered(addresses)).toEqual(["/", "/%C3%A9/", "/a/", "/b/", "/z/"].map((address) => ({ owner: `owner:${address}`, address })));
  expect(ordered(addresses)).toEqual(ordered([...addresses].reverse()));
});
