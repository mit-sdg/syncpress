import { createHash } from "node:crypto";
import { isProxy } from "node:util/types";
import { Marked, type MarkedExtension, type Parser, type Token } from "marked";
import { gfmHeadingId } from "marked-gfm-heading-id";

export class ConvertProfileNotFound extends Error {
  constructor() {
    super("There is no such current rendering profile.");
    this.name = "ConvertProfileNotFound";
  }
}

export class ConvertInvalidInput extends Error {
  constructor() {
    super("A conversion part and source must be well-formed text.");
    this.name = "ConvertInvalidInput";
  }
}

const SUPPORTED_EXTENSIONS = ["tables", "footnotes", "strikethrough", "autolinks"] as const;
type MarkdownExtension = (typeof SUPPORTED_EXTENSIONS)[number];
type ProfileKind = "markdown" | "verbatim";
type Profile = {
  profile: string;
  settingsKey: string;
  name: string;
  kind: ProfileKind;
  extensions: MarkdownExtension[];
  raw: boolean;
  headingIds: boolean;
};
type Conversion<Subject> = {
  conversion: string;
  subject: Subject;
  part: string;
  profile: string;
  source: string;
  digest: string;
  output: string;
};

type ProfileInput = { name: string; kind: string; extensions: readonly string[]; raw: boolean; headingIds: boolean };
type ProfileFailure = {
  status: "invalid";
  code: "INVALID_PROFILE" | "UNSUPPORTED_PROFILE_KIND" | "UNSUPPORTED_EXTENSION" | "INCOMPATIBLE_PROFILE";
  detail: string;
};
type ProfileResult = { status: "declared" | "invalid"; profile?: string; changed?: boolean; code?: ProfileFailure["code"]; detail?: string };
type ConvertResult = { status: "converted" | "failed"; conversion?: string; output?: string; code?: "CONVERSION_FAILED"; detail?: string };

type FootnoteDefinitionToken = {
  type: "footnoteDefinition";
  raw: string;
  label: string;
  tokens: Token[];
};

type FootnoteReferenceToken = {
  type: "footnoteReference";
  raw: string;
  label: string;
};

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function identity(prefix: string, tuple: unknown[]): string {
  return `${prefix}:${digest(JSON.stringify(tuple))}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function readExtensions(input: unknown): Set<string> | undefined {
  if (isProxy(input) || !Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype ||
      Reflect.ownKeys(input).length !== input.length + 1) return undefined;
  const requested = new Set<string>();
  for (let index = 0; index < input.length; index += 1) {
    const property = Object.getOwnPropertyDescriptor(input, String(index));
    if (!property?.enumerable || !("value" in property) ||
        typeof property.value !== "string" || requested.has(property.value)) return undefined;
    requested.add(property.value);
  }
  return requested;
}

function normalizeProfile({ name, kind, extensions: input, raw, headingIds }: ProfileInput): Omit<Profile, "profile" | "settingsKey"> | ProfileFailure {
  const requested = readExtensions(input);
  if (!isText(name) || name === "" || requested === undefined || typeof raw !== "boolean" || typeof headingIds !== "boolean") {
    return { status: "invalid", code: "INVALID_PROFILE", detail: "A rendering profile must have a nonempty name, distinct extension names, and boolean options." };
  }
  if (kind !== "markdown" && kind !== "verbatim") {
    return { status: "invalid", code: "UNSUPPORTED_PROFILE_KIND", detail: "Rendering profile kind must be markdown or verbatim." };
  }
  const extensions = SUPPORTED_EXTENSIONS.filter((extension) => requested.has(extension));
  if (extensions.length !== requested.size) {
    return { status: "invalid", code: "UNSUPPORTED_EXTENSION", detail: "The profile requests an unsupported Markdown extension." };
  }
  if (kind === "verbatim" && (extensions.length !== 0 || !raw || headingIds)) {
    return { status: "invalid", code: "INCOMPATIBLE_PROFILE", detail: "A verbatim profile must have no extensions, raw HTML enabled, and heading IDs disabled." };
  }
  return { name, kind, extensions, raw, headingIds };
}

function footnotes(): MarkedExtension {
  const definitions = new Map<string, FootnoteDefinitionToken>();
  const references = new Map<string, string[]>();
  const usedReferenceIds = new Set<string>();
  const order: string[] = [];
  let parser: Parser | undefined;

  return {
    extensions: [
      {
        name: "footnoteDefinition",
        level: "block",
        start(source) {
          const found = source.match(/^ {0,3}\[\^[A-Za-z0-9_-]+\]:/m);
          return found?.index;
        },
        tokenizer(source) {
          const first = /^(?: {0,3})\[\^([A-Za-z0-9_-]+)\]:[ \t]*(.*)(?:\n|$)/.exec(source);
          if (first === null) return undefined;

          let raw = first[0];
          const lines = [first[2] ?? ""];
          let rest = source.slice(raw.length);
          while (rest !== "") {
            const continuation = /^(?: {4}|\t)(.*)(?:\n|$)/.exec(rest);
            if (continuation !== null) {
              raw += continuation[0];
              lines.push(continuation[1] ?? "");
              rest = rest.slice(continuation[0].length);
              continue;
            }
            const blank = /^[ \t]*\n/.exec(rest);
            if (blank === null || !/^(?: {4}|\t)/.test(rest.slice(blank[0].length))) break;
            raw += blank[0];
            lines.push("");
            rest = rest.slice(blank[0].length);
          }

          const label = first[1]!.toLowerCase();
          const text = lines.join("\n");
          if (text.trim() === "" || definitions.has(label)) throw new Error("Malformed footnote definition.");
          const token: FootnoteDefinitionToken = {
            type: "footnoteDefinition",
            raw,
            label,
            tokens: this.lexer.blockTokens(text, []),
          };
          definitions.set(label, token);
          return token;
        },
        renderer() { return ""; },
        childTokens: ["tokens"],
      },
      {
        name: "footnoteReference",
        level: "inline",
        start(source) {
          return source.search(/\[\^[A-Za-z0-9_-]+\]/);
        },
        tokenizer(source) {
          const found = /^\[\^([A-Za-z0-9_-]+)\]/.exec(source);
          if (found === null) return undefined;
          const label = found[1]!.toLowerCase();
          if (!definitions.has(label)) return undefined;
          return { type: "footnoteReference", raw: found[0], label } satisfies FootnoteReferenceToken;
        },
        renderer(token) {
          parser = this.parser;
          const { label } = token as FootnoteReferenceToken;
          let ids = references.get(label);
          if (ids === undefined) {
            ids = [];
            references.set(label, ids);
            order.push(label);
          }
          const baseId = `fnref-${label}${ids.length === 0 ? "" : `-${ids.length + 1}`}`;
          let id = baseId;
          for (let suffix = 1; usedReferenceIds.has(id); suffix += 1) id = `${baseId}-${suffix}`;
          usedReferenceIds.add(id);
          ids.push(id);
          return `<sup><a href="#fn-${label}" id="${id}" data-footnote-ref aria-describedby="footnote-label">${order.indexOf(label) + 1}</a></sup>`;
        },
      },
    ],
    hooks: {
      postprocess(output) {
        if (parser === undefined) return output;
        // Rendering a reachable definition may discover new references and append
        // to order. Render each definition once before building any backlinks.
        const rendered = new Map<string, string>();
        for (const label of order) rendered.set(label, parser.parse(definitions.get(label)!.tokens));
        const items = order.map((label, index) => {
          const backlinks = references
            .get(label)!
            .map(
              (reference, referenceIndex) =>
                `<a href="#${reference}" data-footnote-backref aria-label="Back to reference ${index + 1}${referenceIndex === 0 ? "" : `-${referenceIndex + 1}`}">&#8617;</a>`,
            )
            .join(" ");
          return `<li id="fn-${label}">\n${rendered.get(label)!}${backlinks}\n</li>`;
        });
        const separator = output === "" || output.endsWith("\n") ? "" : "\n";
        return `${output}${separator}<section class="footnotes" data-footnotes>\n<h2 class="sr-only" id="footnote-label">Footnotes</h2>\n<ol>\n${items.join("\n")}\n</ol>\n</section>\n`;
      },
    },
  };
}

function markdown(profile: Profile, source: string): string {
  const enabled = new Set(profile.extensions);
  const tokenizer: NonNullable<MarkedExtension["tokenizer"]> = {};
  if (!enabled.has("tables")) tokenizer.table = () => undefined;
  if (!enabled.has("strikethrough")) tokenizer.del = () => undefined;
  if (!enabled.has("autolinks")) tokenizer.url = () => undefined;
  if (!enabled.has("footnotes")) {
    tokenizer.def = (value) => (/^ {0,3}\[\^/.test(value) ? undefined : false);
  }

  const renderer: NonNullable<MarkedExtension["renderer"]> = {
    checkbox({ checked, raw }) {
      const marker = /^\[[ xX]\][ \t]*/.exec(raw)?.[0];
      return marker ?? (checked ? "[x] " : "[ ] ");
    },
  };
  if (!profile.raw) renderer.html = ({ text }) => escapeHtml(text);

  const parser = new Marked({
    async: false,
    breaks: false,
    gfm: true,
    pedantic: false,
    silent: false,
    tokenizer,
    renderer,
  });
  if (profile.headingIds) parser.use(gfmHeadingId());
  if (enabled.has("footnotes")) parser.use(footnotes());
  return parser.parse(source, { async: false });
}

/** Convert explicit Markdown and verbatim profiles with slot-local caching. */
export class ConvertingConcept<Subject extends string = string> {
  readonly #profilesByName = new Map<string, Profile>();
  readonly #profilesByID = new Map<string, Profile>();
  readonly #conversionsBySubject = new Map<Subject, Map<string, Conversion<Subject>>>();
  readonly #conversionsByID = new Map<string, Conversion<Subject>>();

  constructor() {}

  declareProfile(input: ProfileInput): ProfileResult {
    const normalized = normalizeProfile(input);
    if ("status" in normalized) return normalized;
    const settingsKey = JSON.stringify([
      normalized.name,
      normalized.kind,
      normalized.extensions,
      normalized.raw,
      normalized.headingIds,
    ]);
    const current = this.#profilesByName.get(normalized.name);
    if (current?.settingsKey === settingsKey) return { status: "declared", profile: current.profile, changed: false };

    if (current !== undefined) {
      this.#profilesByID.delete(current.profile);
      this.#removeConversions((conversion) => conversion.profile === current.profile);
    }
    const profile = digest(settingsKey);
    const record: Profile = { profile, settingsKey, ...normalized, extensions: [...normalized.extensions] };
    this.#profilesByName.set(record.name, record);
    this.#profilesByID.set(record.profile, record);
    return { status: "declared", profile, changed: true };
  }

  convert({ subject, part, profile, source }: { subject: Subject; part: string; profile: string; source: string }): ConvertResult {
    const selected = this.#profilesByID.get(profile);
    if (selected === undefined) throw new ConvertProfileNotFound();
    if (!isText(part) || !isText(source)) throw new ConvertInvalidInput();

    const current = this.#conversionsBySubject.get(subject)?.get(part);
    if (current?.profile === profile && current.source === source) {
      return { status: "converted", conversion: current.conversion, output: current.output };
    }

    let output: string;
    try {
      output = selected.kind === "verbatim" ? source : markdown(selected, source);
    } catch {
      return { status: "failed", code: "CONVERSION_FAILED", detail: "The Markdown source could not be converted." };
    }

    const conversion = identity("conversion", [subject, part]);
    const record: Conversion<Subject> = { conversion, subject, part, profile, source, digest: digest(source), output };
    let parts = this.#conversionsBySubject.get(subject);
    if (parts === undefined) {
      parts = new Map();
      this.#conversionsBySubject.set(subject, parts);
    }
    parts.set(part, record);
    this.#conversionsByID.set(conversion, record);
    return { status: "converted", conversion, output };
  }

  removeConversions({ subject }: { subject: Subject }) {
    const count = this.#conversionsBySubject.get(subject)?.size ?? 0;
    this.#removeConversions((conversion) => conversion.subject === subject);
    return { subject, count };
  }

  _profile(
    { name }: { name: string },
  ): { profile: string; kind: ProfileKind; extensions: MarkdownExtension[]; raw: boolean; headingIds: boolean }[] {
    if (!isText(name)) return [];
    const profile = this.#profilesByName.get(name);
    return profile === undefined
      ? []
      : [
          {
            profile: profile.profile,
            kind: profile.kind,
            extensions: [...profile.extensions],
            raw: profile.raw,
            headingIds: profile.headingIds,
          },
        ];
  }

  _conversion(
    { conversion }: { conversion: string },
  ): { subject: Subject; part: string; profile: string; digest: string; output: string }[] {
    if (typeof conversion !== "string") return [];
    const record = this.#conversionsByID.get(conversion);
    return record === undefined
      ? []
      : [
          {
            subject: record.subject,
            part: record.part,
            profile: record.profile,
            digest: record.digest,
            output: record.output,
          },
        ];
  }

  _for(
    { subject, part }: { subject: Subject; part: string },
  ): { conversion: string; profile: string; digest: string; output: string }[] {
    if (!isText(part)) return [];
    const record = this.#conversionsBySubject.get(subject)?.get(part);
    return record === undefined
      ? []
      : [{ conversion: record.conversion, profile: record.profile, digest: record.digest, output: record.output }];
  }

  #removeConversions(matches: (conversion: Conversion<Subject>) => boolean): void {
    for (const [subject, parts] of this.#conversionsBySubject) {
      for (const [part, conversion] of parts) {
        if (!matches(conversion)) continue;
        parts.delete(part);
        this.#conversionsByID.delete(conversion.conversion);
      }
      if (parts.size === 0) this.#conversionsBySubject.delete(subject);
    }
  }
}
