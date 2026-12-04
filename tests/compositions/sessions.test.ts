import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assemble } from "@mit-sdg/sync-engine/assembly";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { applicationConceptSet as conceptSet } from "@syncpress/concepts";
import { sessions } from "../../src/compositions/sessions.ts";

function fixture() {
  const application = assemble({
    conceptSet,
    instances: conceptSet.implementations(),
    composition: { fullSite: { sessions } },
  });
  return { application, gateway: createGateway({ application }) };
}

const timeout = { timeoutMs: 1_000 };

describe("session boundary", () => {
  test.each(["0.0.0.0", "::", "192.168.1.1", "example.invalid", "127.1", "127.00.0.1", "localhost\n"])(
    "rejects %s before attempting a bind", async (host) => {
      const { gateway } = fixture();
      expect(await gateway.invoke("/serve/open", { host, port: -1 }, timeout)).toEqual({
        ok: false, error: { kind: "domain", value: "NON_LOOPBACK_HOST" },
      });
    },
  );

  test.each(["LocalHost", "127.4.56.255", "::1"])(
    "passes admitted %s to Serving's own port validation", async (host) => {
      const { gateway } = fixture();
      expect(await gateway.invoke("/serve/open", { host, port: -1 }, timeout)).toMatchObject({
        ok: false, error: { kind: "domain", value: "INVALID_SERVER" },
      });
    },
  );

  test.each([
    ["dev", "--port", "65535", "./site"],
    ["build", "--watch", "./site", "./dist"],
    ["inspect", "/post/", "./site"],
  ])("acknowledges the exact accepted command words %j", async (...words) => {
    const { gateway } = fixture();
    expect(await gateway.invoke("/cli/interpret", { arguments: words }, timeout)).toEqual({
      ok: true, value: { words },
    });
  });

  test("rejects a valid argument capture with an out-of-range port", async () => {
    const { gateway } = fixture();
    expect(await gateway.invoke("/cli/interpret", { arguments: ["dev", "--port", "65536"] }, timeout)).toEqual({
      ok: false, error: { kind: "domain", value: "INVALID_USAGE" },
    });
  });

  const directories: string[] = [];
  afterEach(async () => {
    await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
  });

  test("opens a watch with the pinned output and its Installing sibling prefix", async () => {
    const { application, gateway } = fixture();
    const directory = await mkdtemp(join(tmpdir(), "syncpress-session-"));
    directories.push(directory);
    const output = join(directory, "dist");
    const opened = await gateway.invoke("/watch/open", { directory, output, settling: 25 }, timeout);
    if (!opened.ok) throw new Error(JSON.stringify(opened.error));
    const watch = (opened.value as { watch: string }).watch;
    try {
      expect(await application.concepts.Watching._excluded({ watch })).toEqual([{ path: output }]);
      await mkdir(output);
      await writeFile(join(output, "index.html"), "output");
      const transaction = join(directory, ".dist.installing-01");
      await mkdir(transaction);
      await writeFile(join(transaction, "staged.html"), "installation");
      expect(await gateway.invoke("/watch/attend", { watch, within: 100 }, timeout)).toEqual({
        ok: true, value: { changed: false, watching: true },
      });
      await writeFile(join(directory, "page.md"), "authored change");
      expect(await gateway.invoke("/watch/attend", { watch, within: 250 }, timeout)).toEqual({
        ok: true, value: { changed: true, watching: true },
      });
    } finally {
      expect(await gateway.invoke("/watch/close", { watch }, timeout)).toEqual({ ok: true, value: {} });
    }
    expect(await gateway.invoke("/watch/attend", { watch, within: 10 }, timeout)).toEqual({
      ok: true, value: { changed: false, watching: false },
    });
  });
});
