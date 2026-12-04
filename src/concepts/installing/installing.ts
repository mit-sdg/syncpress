import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, open, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";

export class InstallDestinationNotDirected extends Error {
  constructor() {
    super("No destination has been directed.");
    this.name = "InstallDestinationNotDirected";
  }
}

class SnapshotMismatch extends Error {}
class RestorationFailed extends Error {}

const destinationTails = new Map<string, Promise<void>>();

async function acquireDestination(destination: string): Promise<() => void> {
  const key = sep === "\\" ? destination.toLowerCase() : destination;
  const previous = destinationTails.get(key) ?? Promise.resolve();
  let unlock!: () => void;
  const held = new Promise<void>((resolveHeld) => {
    unlock = resolveHeld;
  });
  const tail = previous.then(() => held);
  destinationTails.set(key, tail);
  await previous;
  return () => {
    unlock();
    void tail.finally(() => {
      if (destinationTails.get(key) === tail) destinationTails.delete(key);
    });
  };
}

function errorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

async function statusAt(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if (errorCode(error) === "ENOENT") return undefined;
    throw error;
  }
}

function entryKind(entry: {
  isSymbolicLink(): boolean;
  isBlockDevice(): boolean;
  isCharacterDevice(): boolean;
  isFIFO(): boolean;
  isSocket(): boolean;
}): string {
  if (entry.isSymbolicLink()) return "symlink";
  if (entry.isBlockDevice()) return "block-device";
  if (entry.isCharacterDevice()) return "character-device";
  if (entry.isFIFO()) return "fifo";
  if (entry.isSocket()) return "socket";
  return "unknown";
}

export type Bytes = Uint8Array;
export type TreeEntry = { path: string; content: Bytes };
export type Tree = TreeEntry[];
type Observed = { path: string; kind: string; digest?: string };
type StoredEntry = Observed & { content?: Bytes };
type Snapshot = { mode: number; entries: Map<string, StoredEntry>; directories: Set<string> };
type Direction = { destination: string; prefix: string; snapshot: Snapshot | undefined };
type InstallCode = "INSTALL_INVALID_TREE" | "SNAPSHOT_MISMATCH" | "INSTALLATION_FAILED" | "RESTORATION_FAILED";
type InstallResult = {
  status: "installed" | "failed"; written?: number; replaced?: number; kept?: number; removed?: number;
  code?: InstallCode; detail?: string;
};
type Installation = {
  status: "none" | "installed" | "failed"; written?: number; replaced?: number; kept?: number; removed?: number;
  code?: InstallCode; detail?: string;
};

const installFailureDetails: Record<InstallCode, string> = {
  INSTALL_INVALID_TREE: "The tree to install must use canonical, non-overlapping paths with byte content.",
  SNAPSHOT_MISMATCH: "The destination changed since it was inspected.",
  INSTALLATION_FAILED: "The intended destination tree could not be installed.",
  RESTORATION_FAILED: "The previous destination could not be restored.",
};
type DestinationResult = {
  status: "directed" | "problem";
  destination?: string;
  existing?: number;
  code?: string;
  detail?: string;
};

class InvalidHostDestination extends Error {}

function isHostPath(value: unknown): value is string {
  return typeof value === "string" && value !== "" && value.isWellFormed() && !value.includes("\0");
}

function isTreePath(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed() && value.normalize("NFC") === value &&
    !/[\\\p{Cc}]/u.test(value) &&
    value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

function copyTree(entries: unknown): Map<string, Bytes> | undefined {
  if (!Array.isArray(entries) || Object.getPrototypeOf(entries) !== Array.prototype) return undefined;
  const tree = new Map<string, Bytes>();
  try {
    for (let index = 0; index < entries.length; index += 1) {
      const entry = Object.getOwnPropertyDescriptor(entries, index)?.value;
      if (entry === null || typeof entry !== "object") return undefined;
      const path = Object.getOwnPropertyDescriptor(entry, "path")?.value;
      const content = Object.getOwnPropertyDescriptor(entry, "content")?.value;
      if (!isTreePath(path) || !(content instanceof Uint8Array) || tree.has(path)) return undefined;
      tree.set(path, new Uint8Array(content));
    }
    for (const path of tree.keys()) {
      for (let end = path.indexOf("/"); end !== -1; end = path.indexOf("/", end + 1)) {
        if (tree.has(path.slice(0, end))) return undefined;
      }
    }
  } catch {
    return undefined;
  }
  return tree;
}

function compare(left: string, right: string): number {
  return Buffer.compare(Buffer.from(left), Buffer.from(right));
}

function regular(path: string, content: Bytes): StoredEntry {
  return { path, kind: "file", digest: createHash("sha256").update(content).digest("hex"), content };
}

/** Resolve aliases to existing parent directories even if part of the destination does not exist. */
async function canonicalParent(parent: string): Promise<string> {
  try {
    return await realpath(parent);
  } catch (error) {
    if (errorCode(error) !== "ENOENT" || dirname(parent) === parent) throw error;
    if (await statusAt(parent) !== undefined) throw new InvalidHostDestination("The destination parent is not a usable directory.");
    return join(await canonicalParent(dirname(parent)), basename(parent));
  }
}

async function inspect(destination: string): Promise<Snapshot | undefined> {
  const status = await statusAt(destination);
  if (status === undefined) return undefined;
  if (!status.isDirectory()) throw new InvalidHostDestination("The destination is not a directory.");
  const entries = new Map<string, StoredEntry>();
  const directories = new Set<string>();
  async function walk(directory: string, prefix: string) {
    const children = await readdir(directory, { encoding: "buffer" });
    for (const entry of children) {
      // Bun 1.3 returns plain Uint8Array entries for buffer-encoded readdir; Node and Bun 1.4 return Buffers.
      const bytes = Buffer.isBuffer(entry) ? entry : Buffer.from(entry);
      const name = bytes.toString("utf8");
      if (!Buffer.from(name).equals(bytes)) throw new Error("A destination entry cannot be represented as Unicode text.");
      const path = prefix + name;
      const native = join(directory, name);
      const child = await lstat(native);
      if (child.isDirectory()) {
        directories.add(path);
        await walk(native, path + "/");
      } else if (child.isFile()) {
        const file = await open(native, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
        try {
          if (!(await file.stat()).isFile()) throw new Error("A destination entry changed kind during inspection.");
          entries.set(path, regular(path, await file.readFile()));
        } finally {
          await file.close();
        }
      } else {
        entries.set(path, { path, kind: entryKind(child) });
      }
    }
  }
  await walk(destination, "");
  return { mode: status.mode & 0o777, entries, directories };
}

function sameSnapshot(left: Snapshot, right: Snapshot): boolean {
  if (left.mode !== right.mode || left.directories.size !== right.directories.size ||
    left.entries.size !== right.entries.size ||
    [...left.directories].some((path) => !right.directories.has(path))) return false;
  for (const [path, old] of left.entries) {
    const entry = right.entries.get(path);
    if (entry?.kind !== old.kind ||
      (old.content !== undefined && (entry?.content === undefined || Buffer.compare(old.content, entry.content) !== 0))) {
      return false;
    }
  }
  return true;
}

function hostTreePath(root: string, path: string): string {
  const segments = path.split("/");
  if (sep === "\\" && segments.some((segment) => /[<>:"|?*]|[. ]$/u.test(segment) ||
    /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu.test(segment))) {
    throw new Error("A tree path cannot be represented safely on this host.");
  }
  return join(root, ...segments);
}

async function swap(destination: string, prefix: string, initial: Snapshot | undefined, entries: Map<string, Bytes>): Promise<Snapshot> {
  const parent = dirname(destination);
  await mkdir(parent, { recursive: true });
  if (await realpath(parent) !== parent) throw new Error("The destination parent changed during installation.");
  const transaction = await mkdtemp(prefix);
  const next = join(transaction, "next");
  const previous = join(transaction, "previous");
  let moved = false;
  let preserveTransaction = false;
  try {
    await mkdir(next, { mode: 0o700 });
    for (const [path, bytes] of [...entries].sort(([left], [right]) => compare(left, right))) {
      const target = hostTreePath(next, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes, { flag: "wx" });
    }
    // Some hosts silently alias distinct logical directory names. Verify that
    // the staged tree really has each logical file at the requested path.
    const staged = await inspect(next);
    if (staged === undefined || staged.entries.size !== entries.size || [...entries].some(([path, bytes]) => {
      const stored = staged.entries.get(path)?.content;
      return stored === undefined || Buffer.compare(stored, bytes) !== 0;
    })) {
      throw new Error("The host did not create the requested tree exactly.");
    }
    await chmod(next, initial?.mode ?? 0o755);

    if (await realpath(parent) !== parent) throw new Error("The destination parent changed during installation.");
    if (initial !== undefined) {
      await rename(destination, previous);
      moved = true;
      const current = await inspect(previous);
      if (current === undefined || !sameSnapshot(initial, current)) {
        throw new SnapshotMismatch();
      }
    } else if (await statusAt(destination) !== undefined) {
      throw new SnapshotMismatch();
    }

    await rename(next, destination);
    return { ...staged, mode: initial?.mode ?? 0o755 };
  } catch (error) {
    if (moved) {
      try {
        await rename(previous, destination);
      } catch (restoreError) {
        preserveTransaction = true;
        throw new RestorationFailed(installFailureDetails.RESTORATION_FAILED, { cause: new AggregateError([error, restoreError]) });
      }
    }
    throw error;
  } finally {
    if (!preserveTransaction) {
      // Post-swap cleanup is best effort; it cannot undo a successful rename.
      await rm(transaction, { force: true, recursive: true }).catch(() => undefined);
    }
  }
}

export class InstallingConcept {
  #direction: Direction | undefined;
  #installation: Installation = { status: "none" };

  constructor() {}

  async configureDestination({ destination, prefix }: { destination: string; prefix: string }): Promise<DestinationResult> {
    const invalid = (detail: string): DestinationResult => ({ status: "problem", code: "INVALID_DESTINATION", detail });
    if (!isHostPath(destination) || !isHostPath(prefix)) {
      return invalid("Destination and transaction prefix must be nonempty native paths.");
    }
    const requested = resolve(destination);
    const requestedPrefix = resolve(prefix);
    const parent = dirname(requested);
    if (parent === requested || dirname(requestedPrefix) !== parent || requestedPrefix === requested) {
      return invalid("The destination must not be the filesystem root and the transaction prefix must be a distinct sibling.");
    }
    if (sep === "\\" && requestedPrefix.toLowerCase() === requested.toLowerCase()) {
      return invalid("The transaction prefix must be distinct from the destination.");
    }
    try {
      const actualParent = await canonicalParent(parent);
      const directed = join(actualParent, basename(requested));
      const transactionPrefix = join(actualParent, basename(requestedPrefix));
      const release = await acquireDestination(directed);
      try {
        const snapshot = await inspect(directed);
        this.#direction = { destination: directed, prefix: transactionPrefix, snapshot };
        return { status: "directed", destination: directed, existing: snapshot?.entries.size ?? 0 };
      } finally {
        release();
      }
    } catch (error) {
      if (error instanceof InvalidHostDestination || errorCode(error) === "ENOTDIR") {
        return invalid("The destination is not a directory.");
      }
      return { status: "problem", code: "DESTINATION_UNAVAILABLE", detail: "The destination could not be inspected." };
    }
  }

  async install({ entries }: { entries: Tree }): Promise<InstallResult> {
    const direction = this.#direction;
    if (direction === undefined) throw new InstallDestinationNotDirected();
    const tree = copyTree(entries);
    if (tree === undefined) return this.#fail("INSTALL_INVALID_TREE");
    const { destination, prefix } = direction;
    const release = await acquireDestination(destination);
    try {
      const observed = direction.snapshot;
      const current = await inspect(destination);
      if (observed === undefined ? current !== undefined : current === undefined || !sameSnapshot(observed, current)) {
        return this.#fail("SNAPSHOT_MISMATCH");
      }

      const counts = { written: 0, replaced: 0, kept: 0, removed: 0 };
      for (const [path, bytes] of tree) {
        const prior = observed?.entries.get(path);
        if (prior === undefined) counts.written += 1;
        else if (prior.content === undefined || Buffer.compare(prior.content, bytes) !== 0) counts.replaced += 1;
        else counts.kept += 1;
      }
      for (const path of observed?.entries.keys() ?? []) {
        if (!tree.has(path)) counts.removed += 1;
      }

      direction.snapshot = await swap(destination, prefix, current, tree);
      const result: InstallResult = { status: "installed", ...counts };
      this.#installation = result;
      return { ...result };
    } catch (error) {
      if (error instanceof RestorationFailed) return this.#fail("RESTORATION_FAILED");
      if (error instanceof SnapshotMismatch || error instanceof InvalidHostDestination) return this.#fail("SNAPSHOT_MISMATCH");
      return this.#fail("INSTALLATION_FAILED");
    } finally {
      release();
    }
  }

  #fail(code: InstallCode): InstallResult {
    const result: InstallResult = { status: "failed", code, detail: installFailureDetails[code] };
    this.#installation = result;
    return { ...result };
  }

  _installation(): Installation {
    return { ...this.#installation };
  }

  _destination(): { destination: string; prefix: string }[] {
    if (this.#direction === undefined) return [];
    const { destination, prefix } = this.#direction;
    return [{ destination, prefix }];
  }

  _observed(): Observed[] {
    return [...(this.#direction?.snapshot?.entries.values() ?? [])]
      .sort((left, right) => compare(left.path, right.path))
      .map(({ path, kind, digest }) => digest === undefined ? { path, kind } : { path, kind, digest });
  }
}
