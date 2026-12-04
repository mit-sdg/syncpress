const INVALID_ADDRESS = "An address must be a canonical site-absolute path.";
const ADDRESS_TAKEN = "Another owner has already claimed this address.";

export class ReleaseNotClaimed extends Error {
  constructor() {
    super("This owner has claimed no address.");
    this.name = "ReleaseNotClaimed";
  }
}

type ClaimResult<Owner> = {
  status: "claimed" | "invalid" | "taken"; address: string; claim?: string; changed?: boolean; holder?: Owner;
  code?: "INVALID_ADDRESS" | "ADDRESS_TAKEN"; detail?: string;
};

type Claim<Owner> = { claim: string; owner: Owner; address: string };
type ParsedAddress = { address: string; segments: string[]; directory: boolean };
const encoder = new TextEncoder();
const literalAddressCharacter = /^[A-Za-z0-9._~!$&'()*+,;=:@-]$/;
const forbiddenSegmentCharacter = /[\\/]/u;

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function isPathSegment(value: unknown): value is string {
  return isText(value) && value !== "" && value !== "." && value !== ".." &&
    value.normalize("NFC") === value && !forbiddenSegmentCharacter.test(value);
}

function encodeSegment(segment: string): string {
  let encoded = "";
  for (const character of segment) {
    if (literalAddressCharacter.test(character)) encoded += character;
    else for (const byte of encoder.encode(character)) encoded += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return encoded;
}

function decodeSegment(segment: string): string | undefined {
  try {
    const decoded = decodeURIComponent(segment);
    return isPathSegment(decoded) && encodeSegment(decoded) === segment ? decoded : undefined;
  } catch {
    return undefined;
  }
}

function parseAddress(address: unknown): ParsedAddress | undefined {
  if (!isText(address) || !address.startsWith("/") || address.startsWith("//")) return undefined;
  if (address === "/") return { address, segments: [], directory: true };
  const directory = address.endsWith("/");
  const body = address.slice(1, directory ? -1 : address.length);
  if (body === "") return undefined;
  const segments: string[] = [];
  for (const encoded of body.split("/")) {
    const decoded = decodeSegment(encoded);
    if (decoded === undefined) return undefined;
    segments.push(decoded);
  }
  return !directory && segments.at(-1) === "index.html" ? undefined : { address, segments, directory };
}

function compareText(left: string, right: string): number {
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  const length = Math.min(leftBytes.length, rightBytes.length);
  for (let index = 0; index < length; index += 1) {
    const difference = leftBytes[index]! - rightBytes[index]!;
    if (difference !== 0) return difference;
  }
  return leftBytes.length - rightBytes.length;
}

function claimIdentity(owner: string): string {
  return `claim:${JSON.stringify(owner)}`;
}

/** Maintain one canonical hierarchical address space. */
export class RoutingConcept<Owner extends string = string> {
  readonly #claimsByOwner = new Map<Owner, Claim<Owner>>();
  readonly #claimsByAddress = new Map<string, Claim<Owner>>();

  constructor() {}

  claim({ owner, address }: { owner: Owner; address: string }): ClaimResult<Owner> {
    const parsed = parseAddress(address);
    if (parsed === undefined) return { status: "invalid", address, code: "INVALID_ADDRESS", detail: INVALID_ADDRESS };

    const incumbent = this.#claimsByAddress.get(parsed.address);
    if (incumbent !== undefined && incumbent.owner !== owner) {
      return { status: "taken", address, holder: incumbent.owner, code: "ADDRESS_TAKEN", detail: ADDRESS_TAKEN };
    }

    const current = this.#claimsByOwner.get(owner);
    if (current?.address === parsed.address) {
      return { status: "claimed", claim: current.claim, address: parsed.address, changed: false };
    }

    if (current !== undefined) this.#claimsByAddress.delete(current.address);
    const claim = current?.claim ?? claimIdentity(owner);
    const record = { claim, owner, address: parsed.address };
    this.#claimsByOwner.set(owner, record);
    this.#claimsByAddress.set(parsed.address, record);
    return { status: "claimed", claim, address: parsed.address, changed: true };
  }

  release({ owner }: { owner: Owner }) {
    const claim = this.#claimsByOwner.get(owner);
    if (claim === undefined) throw new ReleaseNotClaimed();
    this.#claimsByOwner.delete(owner);
    this.#claimsByAddress.delete(claim.address);
    return { claim: claim.claim, address: claim.address };
  }

  _address({ owner }: { owner: Owner }): { address: string }[] {
    const claim = this.#claimsByOwner.get(owner);
    return claim === undefined ? [] : [{ address: claim.address }];
  }

  _owner({ address }: { address: string }): { owner: Owner }[] {
    const parsed = parseAddress(address);
    if (parsed === undefined) return [];
    const claim = this.#claimsByAddress.get(parsed.address);
    return claim === undefined ? [] : [{ owner: claim.owner }];
  }

  _claims(): { owner: Owner; address: string }[] {
    return [...this.#claimsByOwner.values()]
      .sort((left, right) => compareText(left.address, right.address))
      .map(({ owner, address }) => ({ owner, address }));
  }
}
