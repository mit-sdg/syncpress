import { expect, test } from "bun:test";
import { DocumentParsingConcept, ParseInvalidText, RemoveDocumentNotFound } from "@concepts/document-parsing/document-parsing.ts";
import { documentParsing as registration } from "@concepts/document-parsing/registry.ts";

function one<T>(rows: T[]): T {
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

function parseValid(parsing: DocumentParsingConcept, input: { subject: string; text: string }) {
  const result = parsing.parseDocument(input);
  const { document, attributes, body, bodyLine } = result;
  if (result.status !== "parsed" || document === undefined || attributes === undefined || body === undefined || bodyLine === undefined) throw new Error(result.detail);
  return { ...result, document, attributes, body, bodyLine };
}

function expectMalformed(attempt: () => ReturnType<DocumentParsingConcept["parseDocument"]>) {
  expect(attempt()).toMatchObject({
    status: "malformed", code: "MALFORMED_ATTRIBUTES",
    detail: "The attributes at the top of this document cannot be parsed.",
  });
}

test("its principle: YAML details and the exact authored body stay together but read separately", () => {
  expect(DocumentParsingConcept.length).toBe(0);
  const documentParsing = new DocumentParsingConcept();
  expect(documentParsing._all()).toEqual([]);
  expect(documentParsing._document({ subject: "post" })).toEqual([]);
  const parsed = parseValid(documentParsing, {
    subject: "post",
    text: "---\ntitle: Compiler Design\ntopics: [compilers, semantics]\n---\n# Notes\n",
  });

  expect(parsed).toEqual({
    status: "parsed", document: 'document:"post"', bodyLine: 5,
    attributes: { title: "Compiler Design", topics: ["compilers", "semantics"] },
    body: "# Notes\n",
  });
  const { status: _parsed, ...row } = parsed;
  expect(documentParsing._document({ subject: "post" })).toEqual([row]);

  const revised = parseValid(documentParsing, { subject: "post", text: "---\ntitle: Revised\n---\nNew body" });
  expect(revised.document).toBe(parsed.document);
  const { status: _revised, ...revisedRow } = revised;
  expect(documentParsing._document({ subject: "post" })).toEqual([revisedRow]);
  expect(documentParsing._all()).toEqual([{ document: parsed.document, subject: "post" }]);
});

test("text without an exact opening fence is entirely body at line one", () => {
  for (const text of [
    "",
    "No heading\nSecond line",
    "\n---\ntitle: after a blank\n---\nbody",
    " ---\ntitle: indented\n---\nbody",
    "--- \ntitle: trailing space\n---\nbody",
    "--- # comment\ntitle: commented\n---\nbody",
    "\ufeff---\ntitle: after a BOM\n---\nbody",
    "---\rtitle: lone CR\r---\rbody",
  ]) {
    const documentParsing = new DocumentParsingConcept();
    const parsed = parseValid(documentParsing, { subject: "plain", text });
    expect(parsed.attributes).toEqual({});
    expect(parsed.body).toBe(text);
    expect(one(documentParsing._document({ subject: "plain" })).bodyLine).toBe(1);
  }
});

test("LF and CRLF fences preserve body text and produce exact one-based body lines", () => {
  const crlf = new DocumentParsingConcept();
  const parsed = crlf.parseDocument({
    subject: "crlf",
    text: "---\r\ntitle: Ada\r\nsummary: Notes\r\n---\r\n\r\nBody\r\n",
  });
  expect(parsed).toMatchObject({ attributes: { title: "Ada", summary: "Notes" }, body: "\r\nBody\r\n" });
  expect(one(crlf._document({ subject: "crlf" })).bodyLine).toBe(5);

  const mixed = new DocumentParsingConcept();
  mixed.parseDocument({ subject: "mixed", text: "---\r\ntitle: Ada\n---\r\nBody" });
  expect(one(mixed._document({ subject: "mixed" }))).toMatchObject({ body: "Body", bodyLine: 4 });

  const atEnd = new DocumentParsingConcept();
  atEnd.parseDocument({ subject: "at-end", text: "---\ntitle: Ada\n---" });
  expect(one(atEnd._document({ subject: "at-end" }))).toMatchObject({ body: "", bodyLine: 4 });

  const afterEnding = new DocumentParsingConcept();
  afterEnding.parseDocument({ subject: "after-ending", text: "---\ntitle: Ada\n---\n" });
  expect(one(afterEnding._document({ subject: "after-ending" }))).toMatchObject({ body: "", bodyLine: 4 });
});

test("only an exact column-zero closing fence closes the header", () => {
  const documentParsing = new DocumentParsingConcept();
  const parsed = parseValid(documentParsing, {
    subject: "scalar",
    text: "---\ndescription: |\n  first\n  ---\n  still metadata\n---\nbody",
  });
  expect(parsed.attributes).toEqual({ description: "first\n---\nstill metadata\n" });
  expect(parsed.body).toBe("body");
  expect(one(documentParsing._document({ subject: "scalar" })).bodyLine).toBe(7);

  for (const text of [
    "---\ntitle: Ada\n ---\nbody",
    "---\ntitle: Ada\n--- \nbody",
    "---\ntitle: Ada\n--- # comment\nbody",
    "---\ntitle: Ada\n...\nbody",
  ]) {
    expectMalformed(() => new DocumentParsingConcept().parseDocument({ subject: "unclosed", text }));
  }
});

test("malformed and unclosed front matter is reported as an outcome", () => {
  for (const text of [
    "---",
    "---\ntitle: Ada",
    "---\ntitle: [\n---\nbody",
    "---\ntitle: !widget Ada\n---\nbody",
  ]) {
    const documentParsing = new DocumentParsingConcept();
    expectMalformed(() => documentParsing.parseDocument({ subject: "broken", text }));
    expect(documentParsing._document({ subject: "broken" })).toEqual([]);
  }
});

test("failed replacements are atomic and preserve the previous valid document", () => {
  const documentParsing = new DocumentParsingConcept();
  const valid = parseValid(documentParsing, { subject: "post", text: "---\ntitle: Valid\n---\nOld body" });
  const before = documentParsing._document({ subject: "post" });

  expectMalformed(() => documentParsing.parseDocument({ subject: "post", text: "---\ntitle: [\n---\nNew body" }));
  expect(documentParsing._document({ subject: "post" })).toEqual(before);
  expectMalformed(() => documentParsing.parseDocument({ subject: "post", text: "---\ntitle: Unclosed" }));
  expect(documentParsing._document({ subject: "post" })).toEqual(before);
  expect(documentParsing._all()).toEqual([{ document: valid.document, subject: "post" }]);
});

test("empty headers are empty mappings and every non-empty root must be a mapping", () => {
  for (const text of ["---\n---\nbody", "---\n# only a comment\n---\nbody", "---\r\n# comment\r\n---\r\nbody"]) {
    expect(parseValid(new DocumentParsingConcept(), { subject: "empty", text }).attributes).toEqual({});
  }

  for (const source of ["null", "Ada", "[one, two]", "- one\n- two", "!!set {one: null}"]) {
    expectMalformed(() => new DocumentParsingConcept().parseDocument({ subject: "root", text: `---\n${source}\n---\nbody` }));
  }

  expect(parseValid(new DocumentParsingConcept(), { subject: "map", text: "---\n!!map { title: Ada }\n---\nbody" }).attributes).toEqual({
    title: "Ada",
  });
});

test("YAML 1.2 Core tags and safe finite numbers form the complete scalar subset", () => {
  const accepted = parseValid(new DocumentParsingConcept(), {
    subject: "values",
    text: `---
text: !!str 12
empty: !!null null
truth: !!bool true
integer: !!int 9007199254740991
negative: -9007199254740991
float: !!float 1.5
largeFloat: 1e308
plain: yes
date: 2026-07-29
sequence: !!seq [one, false, null, 2]
mapping: !!map { nested: value }
---
body`,
  });
  expect(accepted.attributes).toEqual({
    text: "12",
    empty: null,
    truth: true,
    integer: Number.MAX_SAFE_INTEGER,
    negative: Number.MIN_SAFE_INTEGER,
    float: 1.5,
    largeFloat: 1e308,
    plain: "yes",
    date: "2026-07-29",
    sequence: ["one", false, null, 2],
    mapping: { nested: "value" },
  });

  const rejected = [
    "value: !widget abc",
    "value: !!timestamp 2026-07-29",
    "value: !!binary SGVsbG8=",
    "value: !!set {one: null}",
    "value: 9007199254740992",
    "value: -9007199254740992",
    "value: .nan",
    "value: .inf",
    "value: 1e400",
  ];
  for (const source of rejected) {
    expectMalformed(() => new DocumentParsingConcept().parseDocument({ subject: "value", text: `---\n${source}\n---\nbody` }));
  }
});

test("mapping keys are unique literal strings and special names stay safe own properties", () => {
  const accepted = parseValid(new DocumentParsingConcept(), {
    subject: "keys",
    text: `---
"": blank
"1": numeric text
"true": boolean text
"__proto__": safe
"constructor": ordinary
---
body`,
  }).attributes;
  expect(accepted[""]).toBe("blank");
  expect(accepted["1"]).toBe("numeric text");
  expect(accepted.true).toBe("boolean text");
  expect(Object.getOwnPropertyDescriptor(accepted, "constructor")?.value).toBe("ordinary");
  expect(Object.getPrototypeOf(accepted)).toBe(Object.prototype);
  expect(Object.hasOwn(accepted, "__proto__")).toBe(true);
  expect(accepted.__proto__).toBe("safe");
  expect(({} as Record<string, unknown>).safe).toBeUndefined();

  const rejected = [
    "same: first\nsame: second",
    "1: number",
    "true: boolean",
    "null: null",
    "? [one, two]\n: sequence",
    "name: &name title\n*name: value",
  ];
  for (const source of rejected) {
    expectMalformed(() => new DocumentParsingConcept().parseDocument({ subject: "keys", text: `---\n${source}\n---\nbody` }));
  }
});

test("aliases expand independently with a deterministic safety limit", () => {
  const documentParsing = new DocumentParsingConcept();
  const parsed = parseValid(documentParsing, {
    subject: "aliases",
    text: `---
base: &base
  title: Ada
  topics: [one, two]
copy: *base
word: &word hello
words: [*word, *word]
---
body`,
  });
  const attributes = parsed.attributes as {
    base: { title: string; topics: string[] };
    copy: { title: string; topics: string[] };
    words: string[];
  };
  attributes.copy.title = "Changed";
  attributes.copy.topics.push("three");
  expect(attributes.base).toEqual({ title: "Ada", topics: ["one", "two"] });
  expect(attributes.words).toEqual(["hello", "hello"]);

  const sourceWith = (count: number) => `---
value: &value okay
copies:
${Array.from({ length: count }, () => "  - *value").join("\n")}
---
body`;
  expect(parseValid(new DocumentParsingConcept(), { subject: "limit", text: sourceWith(100) }).attributes).toBeDefined();
  expectMalformed(() => new DocumentParsingConcept().parseDocument({ subject: "limit", text: sourceWith(101) }));
  expectMalformed(() =>
    new DocumentParsingConcept().parseDocument({ subject: "cycle", text: "---\nloop: &loop [*loop]\n---\nbody" }),
  );
});

test("action and query observations are deep clones of stored attributes", () => {
  const documentParsing = new DocumentParsingConcept();
  const parsed = parseValid(documentParsing, {
    subject: "clone",
    text: "---\npage:\n  title: Ada\n  topics: [one, two]\n---\nbody",
  });
  const returned = parsed.attributes as { page: { title: string; topics: string[] } };
  returned.page.title = "Changed";
  returned.page.topics.push("three");

  const observed = one(documentParsing._document({ subject: "clone" }));
  expect(observed.attributes).toEqual({ page: { title: "Ada", topics: ["one", "two"] } });
  const queried = observed.attributes as { page: { title: string; topics: string[] } };
  queried.page.title = "Changed again";
  queried.page.topics.length = 0;
  expect(one(documentParsing._document({ subject: "clone" })).attributes).toEqual({
    page: { title: "Ada", topics: ["one", "two"] },
  });
});

test("identities are stable and collision-safe, and listings have one specified order", () => {
  const subjects = ["z", "a", "A", "a:b", 'a"b', "ä"];
  const documentParsing = new DocumentParsingConcept();
  for (const subject of [...subjects].reverse()) parseValid(documentParsing, { subject, text: subject });

  const listed = documentParsing._all();
  expect(listed.map(({ subject }) => subject)).toEqual([...subjects].sort());
  expect(new Set(listed.map(({ document }) => document).values()).size).toBe(subjects.length);
  for (const { document, subject } of listed) expect(document).toBe(`document:${JSON.stringify(subject)}`);

  const first = parseValid(documentParsing, { subject: "stable", text: "first" });
  const replaced = parseValid(documentParsing, { subject: "stable", text: "second" });
  expect(replaced.document).toBe(first.document);
  expect(documentParsing.parseDocument({ subject: "stable", text: "second" })).toEqual(replaced);
  documentParsing.removeDocument({ subject: "stable" });
  expect(parseValid(documentParsing, { subject: "stable", text: "third" }).document).toBe(first.document);
  expect(parseValid(new DocumentParsingConcept(), { subject: "stable", text: "independent" }).document).toBe(first.document);
});

test("forget removes exactly one document and refuses an absent subject", () => {
  const documentParsing = new DocumentParsingConcept();
  const parsed = parseValid(documentParsing, { subject: "post", text: "body" });
  parseValid(documentParsing, { subject: "other", text: "other" });

  expect(documentParsing.removeDocument({ subject: "post" })).toEqual({ document: parsed.document });
  expect(documentParsing._document({ subject: "post" })).toEqual([]);
  expect(documentParsing._all().map(({ subject }) => subject)).toEqual(["other"]);
  expect(() => documentParsing.removeDocument({ subject: "post" })).toThrow(RemoveDocumentNotFound);
  expect(() => documentParsing.removeDocument({ subject: "post" })).toThrow("There is no parsed document for this subject.");
});

test("reports source locations and refuses invalid Unicode without replacing a valid document", () => {
  const parser = new DocumentParsingConcept();
  const subject = "post";
  const valid = parseValid(parser, { subject, text: "---\nnegativeZero: -0.0\n\"<<\": literal\n---\nbody" });
  expect(valid.attributes).toEqual({ negativeZero: 0, "<<": "literal" });
  expect(parser.parseDocument({ subject, text: "---\r\n<<: {title: Ada}\r\n---\nbody" })).toMatchObject({
    status: "malformed", code: "MALFORMED_ATTRIBUTES", line: 2, column: 1,
  });
  expect(parser.parseDocument({ subject, text: "---\ntitle: Ada" })).toMatchObject({
    status: "malformed", code: "MALFORMED_ATTRIBUTES", line: 1, column: 1,
  });
  for (const source of ['title: "\\uD800"', '"\\uD800": value', '%YAML 1.1\n---\ntitle: no']) {
    expectMalformed(() => parser.parseDocument({ subject, text: `---\n${source}\n---\nbody` }));
  }
  expect(() => parser.parseDocument({ subject, text: "\ud800" })).toThrow(ParseInvalidText);
  expect(parser._document({ subject })).toEqual([{
    document: valid.document, attributes: valid.attributes, body: valid.body, bodyLine: valid.bodyLine,
  }]);
  expect(registration.refusals).toEqual({
    PARSE_INVALID_TEXT: ParseInvalidText, REMOVE_DOCUMENT_NOT_FOUND: RemoveDocumentNotFound,
  });
});
