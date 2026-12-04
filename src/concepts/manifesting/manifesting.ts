import { createHash } from "node:crypto";

export class OpenAlreadySealed extends Error {
  constructor() {
    super("A sealed manifest cannot be reopened.");
    this.name = "OpenAlreadySealed";
  }
}

export class BeginManifestNotOpen extends Error {
  constructor() {
    super("The manifest must be open before beginning an attempt.");
    this.name = "BeginManifestNotOpen";
  }
}

export class BeginAttemptExhausted extends Error {
  constructor() {
    super("This producer has no remaining safe attempt number.");
    this.name = "BeginAttemptExhausted";
  }
}

export class IntendManifestNotOpen extends Error {
  constructor() {
    super("The manifest must be open to intend an artifact.");
    this.name = "IntendManifestNotOpen";
  }
}

export class IntendStaleAttempt extends Error {
  constructor() {
    super("This producer attempt is not active.");
    this.name = "IntendStaleAttempt";
  }
}

export class CommitManifestNotOpen extends Error {
  constructor() {
    super("The manifest must be open to commit an attempt.");
    this.name = "CommitManifestNotOpen";
  }
}

export class CommitNotOpen extends Error {
  constructor() {
    super("This producer has no open attempt.");
    this.name = "CommitNotOpen";
  }
}

export class CommitStaleAttempt extends Error {
  constructor() {
    super("This producer attempt is no longer active.");
    this.name = "CommitStaleAttempt";
  }
}

export class AbortManifestNotOpen extends Error {
  constructor() {
    super("The manifest must be open to abort an attempt.");
    this.name = "AbortManifestNotOpen";
  }
}

export class AbortStaleAttempt extends Error {
  constructor() {
    super("This producer attempt is no longer active.");
    this.name = "AbortStaleAttempt";
  }
}

export class AbortAlreadyCommitted extends Error {
  constructor() {
    super("A committed attempt cannot be aborted.");
    this.name = "AbortAlreadyCommitted";
  }
}

export class RetractManifestNotOpen extends Error {
  constructor() {
    super("The manifest must be open to retract a producer.");
    this.name = "RetractManifestNotOpen";
  }
}

export class SealNotOpen extends Error {
  constructor() {
    super("The manifest must be open before sealing.");
    this.name = "SealNotOpen";
  }
}

export class SealAttemptsOpen extends Error {
  constructor() {
    super("The manifest cannot be sealed while producer attempts remain open.");
    this.name = "SealAttemptsOpen";
  }
}

export type Bytes = Uint8Array;
export type Content = Bytes | string;
type Phase = "IDLE" | "OPEN" | "SEALED";
type AttemptState = "OPEN" | "COMMITTED" | "ABORTED";
type Metadata = { digest: string; medium: string };
type Entry = Metadata & { path: string; content: Bytes };
type Intent = Entry & { producer: string; claim: string };
type Intents = Map<string, Intent>;
type Attempt = { attempt: number; state: AttemptState; staged: Intents };
type IntendResult = {
  status: "staged" | "contested" | "invalid" | "attempt-closed";
  intent?: string;
  path: string;
  digest?: string;
  code?: string;
  detail?: string;
};

const encoder = new TextEncoder();

function compare(left: string, right: string): number {
  return Buffer.compare(Buffer.from(left), Buffer.from(right));
}

function pathStatus(path: unknown): "canonical" | "outside" | "invalid" {
  if (typeof path !== "string" || !path.isWellFormed() || path === "") return "invalid";
  if (/^(?:\/|[a-z]:[/\\]|\\\\)/i.test(path)) return "outside";
  if (/[\\\p{Cc}]/u.test(path) || path.normalize("NFC") !== path) return "invalid";
  let depth = 0;
  let canonical = true;
  for (const segment of path.split("/")) {
    if (segment === "..") {
      if (depth === 0) return "outside";
      depth -= 1;
      canonical = false;
    } else if (segment === "" || segment === ".") {
      canonical = false;
    } else {
      depth += 1;
    }
  }
  return canonical ? "canonical" : "invalid";
}

function copyContent(content: unknown): Bytes | undefined {
  if (typeof content === "string") return content.isWellFormed() ? encoder.encode(content) : undefined;
  if (!(content instanceof Uint8Array)) return undefined;
  try {
    return new Uint8Array(content);
  } catch {
    return undefined;
  }
}

function overlaps(left: string, right: string): boolean {
  return left.startsWith(right + "/") || right.startsWith(left + "/");
}

function intentKey(claim: string, path: string): string {
  return JSON.stringify([claim, path]);
}

function compareIntent(left: Intent, right: Intent): number {
  return compare(left.producer, right.producer) || compare(left.claim, right.claim);
}

export class ManifestingConcept {
  #phase: Phase = "IDLE";
  readonly #active = new Map<string, Intents>();
  readonly #attempts = new Map<string, Attempt>();

  constructor() {}

  open(): { changed: boolean } {
    if (this.#phase === "SEALED") throw new OpenAlreadySealed();
    if (this.#phase === "OPEN") return { changed: false };
    this.#phase = "OPEN";
    return { changed: true };
  }

  beginAttempt({ producer }: { producer: string }): { producer: string; attempt: number } {
    if (this.#phase !== "OPEN") throw new BeginManifestNotOpen();
    const latest = this.#attempts.get(producer)?.attempt ?? 0;
    if (latest === Number.MAX_SAFE_INTEGER) throw new BeginAttemptExhausted();
    const attempt = latest + 1;
    this.#attempts.set(producer, { attempt, state: "OPEN", staged: new Map() });
    return { producer, attempt };
  }

  intend({ producer, claim, path, content, medium, attempt }: {
    producer: string; claim: string; path: string; content: Content; medium: string; attempt?: number;
  }): IntendResult {
    if (this.#phase !== "OPEN") throw new IntendManifestNotOpen();
    const latest = this.#attempts.get(producer);
    if (attempt === undefined ? latest?.state === "OPEN" :
      latest === undefined || latest.attempt !== attempt || latest.state === "COMMITTED") {
      throw new IntendStaleAttempt();
    }
    if (attempt !== undefined && latest?.state === "ABORTED") {
      return { status: "attempt-closed", path, code: "ATTEMPT_CLOSED", detail: "This producer attempt was aborted." };
    }

    const validity = pathStatus(path);
    if (validity === "outside") {
      return { status: "invalid", path, code: "PATH_LEAVES_DESTINATION", detail: "An artifact path must stay inside the destination." };
    }
    if (validity === "invalid") {
      return { status: "invalid", path, code: "INVALID_PATH", detail: "An artifact path must use canonical portable form." };
    }
    const bytes = copyContent(content);
    if (bytes === undefined) {
      return { status: "invalid", path, code: "INVALID_CONTENT", detail: "Artifact content must be bytes or well-formed text." };
    }
    if (typeof medium !== "string" || !medium.isWellFormed()) {
      return { status: "invalid", path, code: "INVALID_MEDIUM", detail: "An artifact medium must be well-formed text." };
    }

    const staged = latest?.state === "OPEN" ? latest.staged : undefined;
    const conflict = (row: Intent) => overlaps(row.path, path) ||
      (row.path === path && (row.producer !== producer || row.claim !== claim) && Buffer.compare(row.content, bytes) !== 0);
    const conflicts = [...this.#active].some(([owner, intents]) =>
      (owner !== producer || staged === undefined) && [...intents.values()].some(conflict)) ||
      [...this.#attempts.values()].some((record) => [...record.staged.values()].some(conflict));
    if (conflicts) {
      return { status: "contested", path, code: "PATH_CONTESTED", detail: "This artifact path conflicts with another intended artifact." };
    }

    const key = intentKey(claim, path);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const row = { producer, claim, path, content: bytes, digest, medium };
    if (staged !== undefined) {
      staged.set(key, row);
    } else {
      const active = this.#active.get(producer) ?? new Map<string, Intent>();
      active.set(key, row);
      this.#active.set(producer, active);
    }
    return { status: "staged", intent: "intent:" + JSON.stringify([producer, claim, path]), path, digest };
  }

  commitAttempt({ producer, attempt }: { producer: string; attempt: number }): {
    status: "committed" | "attempt-closed"; producer: string; dropped: number;
  } {
    if (this.#phase !== "OPEN") throw new CommitManifestNotOpen();
    const latest = this.#attempts.get(producer);
    if (latest === undefined || latest.state === "COMMITTED") throw new CommitNotOpen();
    if (latest.attempt !== attempt) throw new CommitStaleAttempt();
    if (latest.state === "ABORTED") return { status: "attempt-closed", producer, dropped: 0 };
    const previous = this.#active.get(producer);
    let dropped = 0;
    for (const key of previous?.keys() ?? []) {
      if (!latest.staged.has(key)) dropped += 1;
    }
    if (latest.staged.size === 0) this.#active.delete(producer);
    else this.#active.set(producer, latest.staged);
    latest.staged = new Map();
    latest.state = "COMMITTED";
    return { status: "committed", producer, dropped };
  }

  abortAttempt({ producer, attempt }: { producer: string; attempt: number }): {
    status: "aborted" | "already-closed"; producer: string; discarded: number;
  } {
    if (this.#phase !== "OPEN") throw new AbortManifestNotOpen();
    const latest = this.#attempts.get(producer);
    if (latest === undefined || latest.attempt !== attempt) throw new AbortStaleAttempt();
    if (latest.state === "COMMITTED") throw new AbortAlreadyCommitted();
    if (latest.state === "ABORTED") return { status: "already-closed", producer, discarded: 0 };
    const discarded = latest.staged.size;
    latest.staged.clear();
    latest.state = "ABORTED";
    return { status: "aborted", producer, discarded };
  }

  retractProducer({ producer }: { producer: string }): { producer: string; count: number } {
    if (this.#phase !== "OPEN") throw new RetractManifestNotOpen();
    const latest = this.#attempts.get(producer);
    const count = (this.#active.get(producer)?.size ?? 0) + (latest?.staged.size ?? 0);
    this.#active.delete(producer);
    if (latest !== undefined) {
      latest.staged.clear();
      latest.state = "ABORTED";
    }
    return { producer, count };
  }

  seal(): { count: number; changed: boolean } {
    if (this.#phase === "IDLE") throw new SealNotOpen();
    if ([...this.#attempts.values()].some((attempt) => attempt.state === "OPEN")) throw new SealAttemptsOpen();
    const changed = this.#phase === "OPEN";
    this.#phase = "SEALED";
    return { count: this.#winners().size, changed };
  }

  _phase(): { phase: Phase } {
    return { phase: this.#phase };
  }

  _intent({ path }: { path: string }): Metadata[] {
    if (pathStatus(path) !== "canonical") return [];
    let winner: Intent | undefined;
    for (const intents of this.#active.values()) {
      for (const row of intents.values()) {
        if (row.path === path && (winner === undefined || compareIntent(row, winner) < 0)) winner = row;
      }
    }
    return winner === undefined ? [] : [{ digest: winner.digest, medium: winner.medium }];
  }

  _claim({ producer, claim, path }: { producer: string; claim: string; path: string }): Metadata[] {
    if (pathStatus(path) !== "canonical") return [];
    const row = this.#active.get(producer)?.get(intentKey(claim, path));
    return row === undefined ? [] : [{ digest: row.digest, medium: row.medium }];
  }

  _producers({ path }: { path: string }): { producer: string }[] {
    if (pathStatus(path) !== "canonical") return [];
    const reserves = (intents: Intents) => [...intents.values()].some((row) =>
      row.path === path || overlaps(row.path, path));
    const active = [...this.#active].filter(([, intents]) => reserves(intents)).map(([producer]) => producer);
    const producers = active.length > 0 ? active : [...this.#attempts]
      .filter(([, record]) => reserves(record.staged))
      .map(([producer]) => producer);
    return producers.sort(compare).map((producer) => ({ producer }));
  }

  _byProducer({ producer }: { producer: string }): { path: string; claim: string; digest: string; medium: string }[] {
    return [...(this.#active.get(producer)?.values() ?? [])]
      .sort((left, right) => compare(left.path, right.path) || compare(left.claim, right.claim))
      .map(({ path, claim, digest, medium }) => ({ path, claim, digest, medium }));
  }

  _open(): { producer: string; attempt: number }[] {
    return [...this.#attempts]
      .filter(([, record]) => record.state === "OPEN")
      .sort(([left], [right]) => compare(left, right))
      .map(([producer, { attempt }]) => ({ producer, attempt }));
  }

  _openFor({ producer }: { producer: string }): { attempt: number }[] {
    const latest = this.#attempts.get(producer);
    return latest?.state === "OPEN" ? [{ attempt: latest.attempt }] : [];
  }

  _latestAttempt({ producer }: { producer: string }): { attempt: number; state: AttemptState }[] {
    const latest = this.#attempts.get(producer);
    return latest === undefined ? [] : [{ attempt: latest.attempt, state: latest.state }];
  }

  _entries(): Entry[] {
    return [...this.#winners().values()].sort((left, right) => compare(left.path, right.path))
      .map(({ path, content, digest, medium }) => ({ path, content: new Uint8Array(content), digest, medium }));
  }

  #winners(): Map<string, Intent> {
    const winners = new Map<string, Intent>();
    for (const intents of this.#active.values()) {
      for (const row of intents.values()) {
        const current = winners.get(row.path);
        if (current === undefined || compareIntent(row, current) < 0) winners.set(row.path, row);
      }
    }
    return winners;
  }
}
