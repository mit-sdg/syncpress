import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  parseDocument,
  type Node,
} from "yaml";

const MALFORMED_ATTRIBUTES = "The attributes at the top of this document cannot be parsed.";
const MAX_ALIAS_EXPANSIONS = 100;
const CORE_TAGS = {
  mapping: new Set([undefined, "tag:yaml.org,2002:map"]),
  sequence: new Set([undefined, "tag:yaml.org,2002:seq"]),
  scalar: new Set([
    undefined,
    "tag:yaml.org,2002:str",
    "tag:yaml.org,2002:null",
    "tag:yaml.org,2002:bool",
    "tag:yaml.org,2002:int",
    "tag:yaml.org,2002:float",
  ]),
} as const;

class MalformedAttributes extends Error {
  constructor(readonly offset?: number) {
    super(MALFORMED_ATTRIBUTES);
  }
}

export class ParseInvalidText extends Error {
  constructor() {
    super("Document text must be well-formed Unicode text.");
    this.name = "ParseInvalidText";
  }
}

export class RemoveDocumentNotFound extends Error {
  constructor() {
    super("There is no parsed document for this subject.");
    this.name = "RemoveDocumentNotFound";
  }
}

type ScalarValue = string | number | boolean | null;
type AttributeMapping = { [key: string]: AttributeValue };
type AttributeSequence = AttributeValue[];
type AttributeValue = ScalarValue | AttributeMapping | AttributeSequence;
type DocumentFacts = {
  document: string;
  attributes: AttributeMapping;
  body: string;
  bodyLine: number;
};
type ParseResult = {
  status: "parsed" | "malformed"; document?: string; attributes?: AttributeMapping; body?: string; bodyLine?: number;
  code?: "MALFORMED_ATTRIBUTES"; detail?: string; line?: number; column?: number;
};
type ParsedDocument = ReturnType<typeof parseDocument>;
type AliasState = { counter: { expansions: number }; resolving: ReadonlySet<Node> };

function malformed(offset?: number): never {
  throw new MalformedAttributes(offset);
}

function malformedResult(error: unknown, source?: string): ParseResult {
  const result = { status: "malformed" as const, code: "MALFORMED_ATTRIBUTES" as const, detail: MALFORMED_ATTRIBUTES };
  if (!(error instanceof MalformedAttributes) || error.offset === undefined) return result;
  if (source === undefined) return { ...result, line: 1, column: 1 };
  const prefix = source.slice(0, error.offset);
  return { ...result, line: prefix.split("\n").length + 1, column: prefix.length - prefix.lastIndexOf("\n") };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function defineValue(record: AttributeMapping, key: string, value: AttributeValue): void {
  Object.defineProperty(record, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

function isFenceLine(text: string, start: number, end: number, hasLineFeed: boolean): boolean {
  const contentEnd = hasLineFeed && end > start && text.charCodeAt(end - 1) === 0x0d ? end - 1 : end;
  return text.slice(start, contentEnd) === "---";
}

function extractFrontMatter(text: string): { source?: string; body: string; bodyLine: number } {
  const firstLineFeed = text.indexOf("\n");
  const firstLineEnd = firstLineFeed === -1 ? text.length : firstLineFeed;
  if (!isFenceLine(text, 0, firstLineEnd, firstLineFeed !== -1)) return { body: text, bodyLine: 1 };
  if (firstLineFeed === -1) malformed(0);

  const headerStart = firstLineFeed + 1;
  let lineStart = headerStart;
  let line = 2;
  while (lineStart <= text.length) {
    const lineFeed = text.indexOf("\n", lineStart);
    const lineEnd = lineFeed === -1 ? text.length : lineFeed;
    if (isFenceLine(text, lineStart, lineEnd, lineFeed !== -1)) {
      const bodyStart = lineFeed === -1 ? text.length : lineFeed + 1;
      return {
        source: text.slice(headerStart, lineStart),
        body: text.slice(bodyStart),
        bodyLine: line + 1,
      };
    }
    if (lineFeed === -1) break;
    lineStart = lineFeed + 1;
    line += 1;
  }
  malformed(0);
}

function normalizeNode(yaml: Node | null, document: ParsedDocument, aliases: AliasState): AttributeValue {
  if (isAlias(yaml)) {
    aliases.counter.expansions += 1;
    if (aliases.counter.expansions > MAX_ALIAS_EXPANSIONS) malformed(yaml.range?.[0]);
    const target = yaml.resolve(document);
    if (target === undefined || aliases.resolving.has(target)) malformed(yaml.range?.[0]);
    return normalizeNode(target, document, {
      counter: aliases.counter,
      resolving: new Set([...aliases.resolving, target]),
    });
  }

  const kind = isMap(yaml) ? "mapping" : isSeq(yaml) ? "sequence" : "scalar";
  if (!CORE_TAGS[kind].has(yaml?.tag)) malformed(yaml?.range?.[0]);

  if (isMap(yaml)) {
    const values: AttributeMapping = {};
    const keys = new Set<string>();
    for (const pair of yaml.items) {
      const keyNode = pair.key;
      if (!isScalar(keyNode) || !CORE_TAGS.scalar.has(keyNode.tag) ||
          typeof keyNode.value !== "string" || !keyNode.value.isWellFormed()) {
        malformed(isScalar(keyNode) ? keyNode.range?.[0] : yaml.range?.[0]);
      }
      const key = keyNode.value;
      if (keys.has(key) || (key === "<<" && keyNode.type === "PLAIN" && keyNode.tag === undefined)) {
        malformed(keyNode.range?.[0]);
      }
      keys.add(key);
      defineValue(values, key, normalizeNode(pair.value as Node | null, document, aliases));
    }
    return values;
  }

  if (isSeq(yaml)) {
    return yaml.items.map((item) => normalizeNode(item as Node | null, document, aliases));
  }

  if (isScalar(yaml)) {
    const value = yaml.value;
    if (typeof value === "bigint") {
      if (value < BigInt(Number.MIN_SAFE_INTEGER) || value > BigInt(Number.MAX_SAFE_INTEGER)) malformed(yaml.range?.[0]);
      return Number(value);
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value)) malformed(yaml.range?.[0]);
      return Object.is(value, -0) ? 0 : value;
    }
    if ((typeof value === "string" && value.isWellFormed()) || typeof value === "boolean" || value === null) return value;
  }

  if (yaml === null) return null;
  malformed(yaml.range?.[0]);
}

function parseAttributes(source: string): AttributeMapping {
  try {
    const document = parseDocument(source, {
      customTags: [],
      intAsBigInt: true,
      logLevel: "silent",
      merge: false,
      prettyErrors: false,
      resolveKnownTags: false,
      schema: "core",
      strict: true,
      uniqueKeys: true,
      version: "1.2",
    });
    const issue = document.errors[0] ?? document.warnings[0];
    if (issue !== undefined) malformed(issue.pos[0]);
    if (document.directives.yaml.version !== "1.2") malformed(0);
    if (document.contents === null) return {};

    const attributes = normalizeNode(document.contents, document, {
      counter: { expansions: 0 },
      resolving: new Set(),
    });
    if (attributes === null || typeof attributes !== "object" || Array.isArray(attributes)) malformed(document.contents.range?.[0]);
    return attributes;
  } catch (error) {
    if (error instanceof MalformedAttributes) throw error;
    throw new MalformedAttributes();
  }
}

function documentIdentity(subject: string): string {
  return `document:${JSON.stringify(subject)}`;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Separate strict YAML front matter from a document body without interpreting its attributes. */
export class DocumentParsingConcept<Subject extends string = string> {
  readonly #documents = new Map<Subject, DocumentFacts>();

  constructor() {}

  parseDocument({ subject, text }: { subject: Subject; text: string }): ParseResult {
    if (typeof text !== "string" || !text.isWellFormed()) throw new ParseInvalidText();
    let source: string | undefined;
    try {
      const extracted = extractFrontMatter(text);
      source = extracted.source;
      const attributes = source === undefined ? {} : parseAttributes(source);
      const record = { document: documentIdentity(subject), attributes, body: extracted.body, bodyLine: extracted.bodyLine };
      const result = { ...record, status: "parsed" as const, attributes: clone(attributes) };
      this.#documents.set(subject, record);
      return result;
    } catch (error) {
      return malformedResult(error, source);
    }
  }

  removeDocument({ subject }: { subject: Subject }) {
    const record = this.#documents.get(subject);
    if (record === undefined) throw new RemoveDocumentNotFound();
    this.#documents.delete(subject);
    return { document: record.document };
  }

  _document({ subject }: { subject: Subject }): DocumentFacts[] {
    const record = this.#documents.get(subject);
    return record === undefined
      ? []
      : [{ document: record.document, attributes: clone(record.attributes), body: record.body, bodyLine: record.bodyLine }];
  }

  _all(): { document: string; subject: Subject }[] {
    return [...this.#documents.entries()]
      .sort(([left], [right]) => compareText(left, right))
      .map(([subject, { document }]) => ({ document, subject }));
  }
}
