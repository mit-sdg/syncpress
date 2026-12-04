import { expect, test } from "bun:test";
import { ConfiguringConcept, LoadInvalidSchema, LoadInvalidSource, RemoveDocumentNotFound, type Schema, type Values } from "@concepts/configuring/configuring.ts";
import { configuring } from "@concepts/configuring/registry.ts";

const subject = "file";
const schema: Schema = {
  type: "mapping",
  fields: {
    settings: { type: "mapping", fields: {
      origin: { type: "httpOrigin" },
      base: { type: "directoryAddress", required: true },
      publish: { type: "boolean", default: false },
    } },
    output: { type: "relativePath", default: "dist" },
    entries: { type: "list", items: { type: "mapping", fields: {
      match: { type: "glob", required: true },
      data: { type: "mapping", additional: true, default: {} },
      size: { type: "positiveInteger" },
      ratio: { type: "number" },
    } } },
  },
  dependencies: [{ when: ["settings", "publish"], equals: true, requires: ["settings", "origin"] }],
};
const open: Schema = { type: "mapping", additional: true };

test("constructs without arguments, registers refusal codes, and reports empty queries", () => {
  expect(ConfiguringConcept.length).toBe(0);
  const c = new ConfiguringConcept();
  expect(c._accepted({ subject })).toStrictEqual([]);
  expect(c._node({ subject, path: [] })).toStrictEqual([]);
  expect(c._location({ subject, path: [] })).toStrictEqual([]);
  expect(c._problems({ subject })).toStrictEqual([]);
  expect(() => c.remove({ subject })).toThrow(RemoveDocumentNotFound);
  expect(configuring.refusals).toEqual({
    LOAD_INVALID_SOURCE: LoadInvalidSource,
    LOAD_INVALID_SCHEMA: LoadInvalidSchema,
    REMOVE_DOCUMENT_NOT_FOUND: RemoveDocumentNotFound,
  });
});

test("applies declarative defaults, indexes exact paths, copies values, and retains stable identities", () => {
  const c = new ConfiguringConcept();
  const source = "settings:\n  base: /home/\n  origin: https://example.com/\nentries:\n  - match: '**/*.md'\n    size: 4\n    ratio: -0.0";
  const first = c.load({ subject, source, schema });
  expect(first).toStrictEqual({ status: "accepted", document: expect.any(String), changed: true, problemCount: 0 });
  expect(c._accepted({ subject })).toStrictEqual([{
    document: first.document,
    values: {
      settings: { base: "/home/", origin: "https://example.com", publish: false },
      output: "dist", entries: [{ match: "**/*.md", size: 4, ratio: 0, data: {} }],
    },
  }]);
  const node = c._node({ subject, path: ["settings", "base"] })[0]!.node;
  const entry = c._node({ subject, path: ["entries", "0"] })[0]!.node;
  expect(c._node({ subject, path: ["settings", "base"] })).toStrictEqual([{ node, line: 2, column: 9 }]);
  expect(c._location({ subject, path: ["settings", "base", "missing"] })).toStrictEqual([{ line: 2, column: 9 }]);
  expect(c._node({ subject, path: ["settings", "publish"] })).toStrictEqual([
    { node: expect.any(String), line: 2, column: 3 },
  ]);
  expect(c._node({ subject, path: ["output"] })).toStrictEqual([{ node: expect.any(String), line: 1, column: 1 }]);
  expect(c._items({ subject, path: ["entries"] })).toStrictEqual([
    { index: 0, value: { match: "**/*.md", size: 4, ratio: 0, data: {} }, node: entry },
  ]);
  expect(c._entries({ subject, path: ["settings"] })).toStrictEqual([
    { key: "base", value: "/home/", node },
    { key: "origin", value: "https://example.com", node: expect.any(String) },
    { key: "publish", value: false, node: expect.any(String) },
  ]);
  (c._accepted({ subject })[0]!.values.settings as Values).base = "changed";
  (c._value({ subject, path: ["entries", "0"] })[0]!.value as Values).size = 8;
  expect(c._value({ subject, path: ["settings", "base"] })).toStrictEqual([{ value: "/home/" }]);
  expect(c._value({ subject, path: ["entries", "0", "size"] })).toStrictEqual([{ value: 4 }]);
  expect(c._value({ subject, path: ["entries", "00"] })).toStrictEqual([]);
  expect(c._value({ subject, path: Array(1) })).toStrictEqual([]);
  expect(c._items({ subject, path: ["settings"] })).toStrictEqual([]);
  expect(c._entries({ subject, path: ["entries"] })).toStrictEqual([]);
  expect(c.load({ subject, source, schema: { fields: schema.fields, dependencies: schema.dependencies, type: "mapping" } }))
    .toStrictEqual({ ...first, changed: false });
  expect(c.remove({ subject })).toStrictEqual({ document: first.document });
  expect(c._node({ subject, path: ["settings", "base"] })).toStrictEqual([]);
  expect(c.load({ subject, source, schema })).toStrictEqual(first);
  expect(c._node({ subject, path: ["settings", "base"] })[0]!.node).toBe(node);
});

test("an open mapping keeps undeclared Core values without bypassing declared rules", () => {
  const c = new ConfiguringConcept();
  const schema: Schema = {
    type: "mapping",
    fields: { options: { type: "mapping", open: true, fields: {
      base: { type: "directoryAddress", default: "/" },
      origin: { type: "httpOrigin" },
    } } },
  };
  const source = 'options:\n  origin: https://example.test/\n  extra: { title: 42, tags: [first, true, null] }\n  __proto__: off\n';
  expect(c.load({ subject, source, schema }).status).toBe("accepted");
  expect(c._value({ subject, path: ["options"] })).toStrictEqual([{ value: {
    base: "/", origin: "https://example.test", extra: { title: 42, tags: ["first", true, null] }, ["__proto__"]: "off",
  } }]);
  expect(c._node({ subject, path: ["options", "extra", "title"] })).toStrictEqual([
    { node: expect.any(String), line: 3, column: 19 },
  ]);
  expect(c.load({ subject, source: "options: { base: bad, meta: true }\noutside: true\n", schema }).status).toBe("invalid");
  expect(c._problems({ subject })).toMatchObject([
    { code: "INVALID_FIELD", line: 1, column: 18 },
    { code: "UNKNOWN_KEY", line: 2, column: 10 },
  ]);
});

test("a disabled mapping is omitted from value queries and dependencies, but retains its YAML node", () => {
  const c = new ConfiguringConcept();
  const schema: Schema = {
    type: "mapping",
    fields: {
      features: { type: "mapping", fields: {
        connector: { type: "mapping", disableable: true, fields: { endpoint: { type: "string", required: true } } },
        other: { type: "boolean" },
      } },
      owner: { type: "string" },
    },
    dependencies: [{ when: ["features", "connector"], requires: ["owner"] }],
  };
  const path = ["features", "connector"];
  const enabled = "features:\n  connector: { endpoint: example }\n  other: false\nowner: Ada\n";
  expect(c.load({ subject, source: enabled, schema }).status).toBe("accepted");
  expect(c._value({ subject, path })).toStrictEqual([{ value: { endpoint: "example" } }]);
  const node = c._node({ subject, path })[0]!.node;

  const source = "features:\n  connector: false\n  other: false\n";
  const disabled = c.load({ subject, source, schema });
  expect(disabled).toMatchObject({ status: "accepted", changed: true, problemCount: 0 });
  expect(c.load({ subject, source, schema })).toStrictEqual({ ...disabled, changed: false });
  expect(c._accepted({ subject })).toStrictEqual([{ document: disabled.document, values: { features: { other: false } } }]);
  expect(c._value({ subject, path })).toStrictEqual([]);
  expect(c._items({ subject, path })).toStrictEqual([]);
  expect(c._entries({ subject, path })).toStrictEqual([]);
  expect(c._entries({ subject, path: ["features"] })).toStrictEqual([{ key: "other", value: false, node: expect.any(String) }]);
  expect(c._node({ subject, path })).toStrictEqual([{ node, line: 2, column: 14 }]);
  expect(c._location({ subject, path })).toStrictEqual([{ line: 2, column: 14 }]);

  expect(c.load({ subject, source: "features:\n  other: false\n", schema }).status).toBe("accepted");
  expect(c._accepted({ subject })).toStrictEqual([{ document: disabled.document, values: { features: { other: false } } }]);
  expect(c._node({ subject, path })).toStrictEqual([]);
});

test("disableable mappings reject all non-mapping values except false and still validate mappings", () => {
  const c = new ConfiguringConcept();
  const schema: Schema = {
    type: "mapping",
    fields: { option: { type: "mapping", disableable: true, fields: { name: { type: "string", required: true } } } },
  };
  for (const value of ["true", "null", "0", '"false"', "[]"]) {
    expect(c.load({ subject, source: `option: ${value}\n`, schema })).toMatchObject({ status: "invalid", problemCount: 1 });
    expect(c._accepted({ subject })).toStrictEqual([]);
    expect(c._problems({ subject })).toStrictEqual([{ code: "INVALID_FIELD", message: expect.any(String), line: 1, column: 9 }]);
  }
  expect(c.load({ subject, source: "option: {}\n", schema }).status).toBe("invalid");
  expect(c._problems({ subject })).toStrictEqual([{ code: "REQUIRED_FIELD", message: expect.any(String), line: 1, column: 9 }]);
  expect(c.load({ subject, source: "option: false\n", schema: {
    type: "mapping", fields: { option: { type: "mapping" } },
  } }).status).toBe("invalid");
  expect(c._problems({ subject })[0]?.code).toBe("INVALID_FIELD");
});

test("disabled defaults and additional mapping entries are omitted without losing declared entries", () => {
  const c = new ConfiguringConcept();
  const schema: Schema = {
    type: "mapping",
    fields: {
      defaultOff: { type: "mapping", disableable: true, default: false },
      defaultOn: { type: "mapping", disableable: true, default: {} },
    },
    additional: { type: "mapping", disableable: true },
  };
  const result = c.load({ subject, source: "defaultOn: false\noff: false\non: {}\n", schema });
  expect(result.status).toBe("accepted");
  expect(c._accepted({ subject })).toStrictEqual([{ document: result.document, values: { on: {} } }]);
  expect(c._node({ subject, path: ["defaultOff"] })).toStrictEqual([]);
  expect(c._node({ subject, path: ["off"] })).toStrictEqual([{ node: expect.any(String), line: 2, column: 6 }]);
});

test("an invalid reload replaces accepted status and preserves parsed nodes and all rule problems", () => {
  const c = new ConfiguringConcept();
  const first = c.load({ subject, source: "settings: { base: / }", schema });
  const source = "extra: true\nsettings:\n  base: /wrong\n  publish: true\nentries:\n  - match: 'a/{'\n    size: 0";
  const result = c.load({ subject, source, schema });
  expect(result).toStrictEqual({ status: "invalid", document: first.document, changed: true, problemCount: 5 });
  expect(c.load({ subject, source, schema })).toStrictEqual(result);
  expect(c._accepted({ subject })).toStrictEqual([]);
  expect(c._value({ subject, path: ["settings"] })).toStrictEqual([]);
  expect(c._node({ subject, path: ["settings", "base"] })).toStrictEqual([{ node: expect.any(String), line: 3, column: 9 }]);
  expect(c._node({ subject, path: ["output"] })).toStrictEqual([]);
  const problems = c._problems({ subject });
  expect(problems).toStrictEqual([
    { code: "UNKNOWN_KEY", message: expect.any(String), line: 1, column: 8 },
    { code: "INVALID_FIELD", message: expect.any(String), line: 3, column: 9 },
    { code: "INVALID_FIELD", message: expect.any(String), line: 6, column: 12 },
    { code: "INVALID_FIELD", message: expect.any(String), line: 7, column: 11 },
    { code: "MISSING_DEPENDENCY", message: expect.any(String), line: 4, column: 12 },
  ]);
  problems[0]!.message = "changed";
  expect(c._problems({ subject })[0]!.message).not.toBe("changed");
  expect(c.remove({ subject })).toStrictEqual({ document: first.document });
  expect(c._problems({ subject })).toStrictEqual([]);
});

test("normalizes Core values, protects own keys, and locates alias-derived paths", () => {
  const c = new ConfiguringConcept();
  const source = [
    '__proto__: { protected: true }', 'ñ: no', '"<<": literal', 'a: &a { item: null }',
    'b: *a', 'hex: 0xAF', 'octal: 0o20', 'empty:',
  ].join("\n");
  expect(c.load({ subject, source, schema: open }).status).toBe("accepted");
  const values = c._accepted({ subject })[0]!.values;
  expect(Object.hasOwn(values, "__proto__")).toBe(true);
  expect(c._value({ subject, path: ["__proto__", "protected"] })).toStrictEqual([{ value: true }]);
  expect(c._value({ subject, path: ["constructor"] })).toStrictEqual([]);
  expect(c._value({ subject, path: ["b", "item"] })).toStrictEqual([{ value: null }]);
  expect(c._node({ subject, path: ["b", "item"] })).toStrictEqual([{ node: expect.any(String), line: 5, column: 4 }]);
  expect(c._value({ subject, path: ["hex"] })).toStrictEqual([{ value: 175 }]);
  expect(c._value({ subject, path: ["octal"] })).toStrictEqual([{ value: 16 }]);
  expect(c._value({ subject, path: ["empty"] })).toStrictEqual([{ value: null }]);
  expect(c._entries({ subject, path: [] }).map(({ key }) => key))
    .toStrictEqual(["<<", "__proto__", "a", "b", "empty", "hex", "octal", "ñ"]);
});

test("accepts an explicitly tagged Core string key named << but still rejects a plain merge key", () => {
  const c = new ConfiguringConcept();
  expect(c.load({ subject, source: "!!str <<: test", schema: open })).toStrictEqual({
    status: "accepted", document: expect.any(String), changed: true, problemCount: 0,
  });
  expect(c._accepted({ subject })).toStrictEqual([{ document: expect.any(String), values: { "<<": "test" } }]);
  expect(c.load({ subject, source: "<<: test", schema: open }).status).toBe("invalid");
  expect(c._accepted({ subject })).toStrictEqual([]);
  expect(c._problems({ subject })).toStrictEqual([
    { code: "YAML_MERGE_KEY", message: expect.any(String), line: 1, column: 1 },
  ]);
});

test("accepts canonical directory routes with percent-encoded controls", () => {
  const c = new ConfiguringConcept();
  const route = "/%01/";
  expect(c.load({ subject, source: `settings: { base: "${route}" }`, schema }).status).toBe("accepted");
  expect(c._value({ subject, path: ["settings", "base"] })).toStrictEqual([{ value: route }]);
  for (const noncanonical of ["/%2F/", "/%5C/", "/%2e/", "/%01", "/x/index.html"]) {
    expect(c.load({ subject, source: `settings: { base: "${noncanonical}" }`, schema }).status).toBe("invalid");
  }
});

test("rejects non-Core YAML and accumulates source-located errors", () => {
  const c = new ConfiguringConcept();
  for (const source of [
    "x: 1\nx: 2",
    "[one, two]",
    "",
    "x: !!timestamp 2002-12-14",
    "x: !custom a",
    "%YAML 1.1\n---\nx: yes",
    "x: &map { y: 1 }\n<<: *map",
    "2: non-string key",
    "x: 9007199254740993",
    "x: !!float 9007199254740993",
    "x: .inf",
    'x: "\\uD800"',
    "x: &x [*x]",
    "x: &x [1]\ny: [" + Array(101).fill("*x").join(", ") + "]",
    "---\nx: first\n---\nx: second",
  ]) {
    const result = c.load({ subject, source, schema: open });
    expect(result.status).toBe("invalid");
    expect(result.problemCount).toBeGreaterThan(0);
    expect(c._problems({ subject }).every(({ line, column }) => line > 0 && column > 0)).toBe(true);
  }
  const source = "bad: 9007199254740993\nalsoBad: .nan\ngood: 5";
  expect(c.load({ subject, source, schema: open }).problemCount).toBe(2);
  expect(c._node({ subject, path: ["good"] })).toStrictEqual([{ node: expect.any(String), line: 3, column: 7 }]);
});

test("refusing invalid inputs leaves the current document and copied schema intact", () => {
  const c = new ConfiguringConcept();
  const editable: Schema = { type: "mapping", fields: { field: { type: "string", default: "before" } } };
  c.load({ subject, source: "{}", schema: editable });
  editable.fields!.field!.default = "after";
  expect(c._value({ subject, path: ["field"] })).toStrictEqual([{ value: "before" }]);
  expect(() => c.load({ subject, source: "\ud800", schema: open })).toThrow(LoadInvalidSource);
  for (const schema of [
    { type: "string" }, { type: "mapping", fields: { f: { type: "boolean", default: "yes" } } },
    { type: "mapping", extra: true }, { type: "mapping", dependencies: [{ when: [1], requires: [] }] },
    { type: "mapping", fields: { f: { type: "list", default: new Array(1) } } },
    { type: "mapping", fields: { f: { type: "mapping", disableable: "yes" } } },
    { type: "mapping", fields: { f: { type: "boolean", disableable: true } } },
    { type: "mapping", open: "yes" },
    { type: "mapping", fields: { f: { type: "boolean", open: true } } },
  ]) {
    expect(() => c.load({ subject, source: "{}", schema: schema as Schema })).toThrow(LoadInvalidSchema);
  }
  expect(c._value({ subject, path: ["field"] })).toStrictEqual([{ value: "before" }]);
});
