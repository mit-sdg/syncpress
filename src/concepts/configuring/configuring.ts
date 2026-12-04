import picomatch from "picomatch";
import { isAlias, isMap, isScalar, isSeq, LineCounter, parseDocument, type Node } from "yaml";

export class LoadInvalidSource extends Error {
  constructor() {
    super("Configuration source must be well-formed text.");
    this.name = "LoadInvalidSource";
  }
}

export class LoadInvalidSchema extends Error {
  constructor() {
    super("Configuration schema must be a valid declarative schema.");
    this.name = "LoadInvalidSchema";
  }
}

export class RemoveDocumentNotFound extends Error {
  constructor() {
    super("There is no configuration document for this subject.");
    this.name = "RemoveDocumentNotFound";
  }
}

export type Value = null | boolean | number | string | Value[] | Values;
export type Values = { [key: string]: Value };
export type Keys = string[];
export type Problem = { code: string; message: string; line: number; column: number };

type ScalarKind = "boolean" | "string" | "number" | "positiveInteger" |
  "relativePath" | "directoryAddress" | "httpOrigin" | "glob";

/** Paths in a dependency are relative to the mapping on which it is declared. */
export type Dependency = { when: Keys; equals?: Value; requires: Keys };
type Presence = { required?: boolean; default?: Value };
export type MappingField = Presence & {
  type: "mapping";
  disableable?: boolean;
  open?: boolean;
  fields?: { [name: string]: Field };
  additional?: true | Field;
  dependencies?: Dependency[];
};
export type Field = MappingField | (Presence & (
  { type: ScalarKind } | { type: "list"; items?: Field }
));
export type Schema = MappingField;

type Coordinates = { line: number; column: number };
type Index = Map<string, Coordinates>;
type DocumentRecord = {
  document: string;
  source: string;
  schemaKey: string;
  values?: Values;
  nodes: Index;
  problems: Problem[];
};

const start = { line: 1, column: 1 };
const coreTags = {
  mapping: new Set([undefined, "tag:yaml.org,2002:map"]),
  sequence: new Set([undefined, "tag:yaml.org,2002:seq"]),
  scalar: new Set([undefined, "tag:yaml.org,2002:str", "tag:yaml.org,2002:null",
    "tag:yaml.org,2002:bool", "tag:yaml.org,2002:int", "tag:yaml.org,2002:float"]),
};
const scalarKinds = new Set<unknown>([
  "boolean", "string", "number", "positiveInteger", "relativePath", "directoryAddress", "httpOrigin", "glob",
]);

function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function isOrdinaryArray(value: unknown): value is unknown[] {
  return Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype;
}

function isPlainMapping(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

function isMapping(value: Value | undefined): value is Values {
  return value !== undefined && value !== null && typeof value === "object" && !Array.isArray(value);
}

function compare(a: string, b: string): number {
  return Buffer.compare(Buffer.from(a), Buffer.from(b));
}

function define<V>(record: Record<string, V>, key: string, value: V): void {
  Object.defineProperty(record, key, { value, enumerable: true, configurable: true, writable: true });
}

function own<V>(record: Record<string, V>, key: string): V | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function pathKey(path: Keys): string {
  return JSON.stringify(path);
}

function nearest(index: Index, path: Keys): Coordinates | undefined {
  for (let length = path.length; length >= 0; length -= 1) {
    const position = index.get(pathKey(path.slice(0, length)));
    if (position !== undefined) return { ...position };
  }
  return undefined;
}

function keys(value: unknown): Keys | undefined {
  if (!isOrdinaryArray(value)) return undefined;
  const result: Keys = [];
  for (let index = 0; index < value.length; index += 1) {
    const entry = Object.getOwnPropertyDescriptor(value, index)?.value;
    if (!isText(entry)) return undefined;
    result.push(entry);
  }
  return result;
}

function at(value: Value | undefined, path: Keys): Value | undefined {
  let current = value;
  for (const key of path) {
    if (isMapping(current)) current = own(current, key);
    else if (Array.isArray(current) && /^(0|[1-9][0-9]*)$/.test(key)) current = current[Number(key)];
    else return undefined;
  }
  return current;
}

function canonicalKey(value: Value): string {
  if (Array.isArray(value)) return "[" + value.map(canonicalKey).join(",") + "]";
  if (isMapping(value)) {
    return "{" + Object.keys(value).sort(compare).map((key) => JSON.stringify(key) + ":" + canonicalKey(value[key]!)).join(",") + "}";
  }
  return JSON.stringify(value);
}

/** Copy ordinary declarative data without executing its accessors. */
function normalizeData(value: unknown, visiting = new Set<object>()): Value {
  if (value === null || typeof value === "boolean" || isText(value)) return value;
  if (typeof value === "number" && Number.isFinite(value)) return Object.is(value, -0) ? 0 : value;
  if (typeof value !== "object" || value === null || visiting.has(value)) {
    throw new LoadInvalidSchema();
  }
  visiting.add(value);
  try {
    if (isOrdinaryArray(value)) {
      const result: Value[] = [];
      for (let index = 0; index < value.length; index += 1) {
        result.push(normalizeData(Object.getOwnPropertyDescriptor(value, index)?.value, visiting));
      }
      if (Reflect.ownKeys(value).length !== value.length + 1) throw new LoadInvalidSchema();
      return result;
    }
    if (!isPlainMapping(value)) throw new LoadInvalidSchema();
    const result: Values = {};
    for (const key of Reflect.ownKeys(value)) {
      if (!isText(key)) throw new LoadInvalidSchema();
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor?.enumerable !== true) throw new LoadInvalidSchema();
      define(result, key, normalizeData(descriptor.value, visiting));
    }
    return result;
  } finally {
    visiting.delete(value);
  }
}

function isDisabledMapping(field: Field, value: Value): boolean {
  return field.type === "mapping" && field.disableable === true && value === false;
}

function validateField(value: Value, defaults: Array<[Field, Value]>, mappingEntry = false): void {
  if (!isMapping(value) || !Object.hasOwn(value, "type")) throw new LoadInvalidSchema();
  const type = value.type;
  const allowed = new Set(["type", "required", "default"]);
  const required = own(value, "required");
  if (required !== undefined && typeof required !== "boolean") throw new LoadInvalidSchema();
  if (type === "mapping") {
    allowed.add("fields").add("additional").add("dependencies").add("open");
    const open = own(value, "open");
    if (open !== undefined && typeof open !== "boolean") throw new LoadInvalidSchema();
    // Only a mapping entry can be omitted without changing the root or shifting YAML list indices.
    if (mappingEntry) allowed.add("disableable");
    const disableable = own(value, "disableable");
    if (disableable !== undefined && typeof disableable !== "boolean") throw new LoadInvalidSchema();
    const fields = own(value, "fields");
    if (fields !== undefined) {
      if (!isMapping(fields)) throw new LoadInvalidSchema();
      for (const child of Object.values(fields)) validateField(child, defaults, true);
    }
    const additional = own(value, "additional");
    if (additional !== undefined && additional !== true) validateField(additional, defaults, true);
    const dependencies = own(value, "dependencies");
    if (dependencies !== undefined) {
      if (!Array.isArray(dependencies)) throw new LoadInvalidSchema();
      for (const dependency of dependencies) {
        if (!isMapping(dependency) || keys(own(dependency, "when")) === undefined ||
          keys(own(dependency, "requires")) === undefined ||
          Object.keys(dependency).some((key) => key !== "when" && key !== "equals" && key !== "requires")) {
          throw new LoadInvalidSchema();
        }
      }
    }
  } else if (type === "list") {
    allowed.add("items");
    const items = own(value, "items");
    if (items !== undefined) validateField(items, defaults);
  } else if (!scalarKinds.has(type)) {
    throw new LoadInvalidSchema();
  }
  if (Object.keys(value).some((key) => !allowed.has(key))) throw new LoadInvalidSchema();
  const fallback = own(value, "default");
  if (fallback !== undefined) defaults.push([value as unknown as Field, fallback]);
}

function normalizeSchema(input: unknown): { schema: Schema; schemaKey: string } {
  try {
    const data = normalizeData(input);
    const defaults: Array<[Field, Value]> = [];
    validateField(data, defaults);
    if (!isMapping(data) || data.type !== "mapping") throw new LoadInvalidSchema();
    // Validate defaults by the same rules used for caller values, including
    // nested defaults and dependencies inside the defaulted mapping.
    for (const [field, value] of defaults) {
      if (!isDisabledMapping(field, value)) {
        evaluate(field, value, [], () => { throw new LoadInvalidSchema(); }, new Set());
      }
    }
    return { schema: data as unknown as Schema, schemaKey: canonicalKey(data) };
  } catch (error) {
    if (error instanceof LoadInvalidSchema) throw error;
    throw new LoadInvalidSchema();
  }
}

function canonicalDirectory(value: string): boolean {
  if (!value.startsWith("/") || !value.endsWith("/")) return false;
  if (value === "/") return true;
  return value.slice(1, -1).split("/").every((part) => {
    try {
      const decoded = decodeURIComponent(part);
      if (decoded === "" || decoded === "." || decoded === ".." ||
        decoded.normalize("NFC") !== decoded || /[\\/]/u.test(decoded)) return false;
      const canon = [...decoded].map((character) =>
        /^[A-Za-z0-9._~!$&'()*+,;=:@-]$/.test(character) ? character : encodeURIComponent(character)).join("");
      return part === canon;
    } catch {
      return false;
    }
  });
}

function portablePath(value: string): boolean {
  return value !== "" && value.normalize("NFC") === value && !/^[a-z]:\//i.test(value) &&
    !/[\\\u0000-\u001f\u007f]/u.test(value) &&
    value.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

function httpOrigin(value: string): string | undefined {
  if (!URL.canParse(value)) return undefined;
  const parsed = new URL(value);
  return (parsed.protocol === "http:" || parsed.protocol === "https:") &&
    (value === parsed.origin || value === parsed.origin + "/") ? parsed.origin : undefined;
}

function portableGlob(value: string): boolean {
  if (!portablePath(value) || value.startsWith("!")) return false;
  try {
    picomatch.makeRe(value, { dot: true, nocase: false, nonegate: true, strictBrackets: true, debug: true });
    return true;
  } catch {
    return false;
  }
}

type Report = (code: string, message: string, path: Keys) => void;

function evaluate(field: Field, input: Value, path: Keys, report: Report, invalidYamlPaths: Set<string>): Value {
  if (invalidYamlPaths.has(pathKey(path))) return input;
  const type = field.type;
  if (type === "mapping" && isMapping(input)) {
    const values: Values = {};
    const fields = field.fields ?? {};
    for (const [key, value] of Object.entries(input)) {
      const rule = own(fields, key) ?? (field.open === true ? true : field.additional);
      const child = [...path, key];
      if (rule === undefined) report("UNKNOWN_KEY", "This mapping does not allow the key " + JSON.stringify(key) + ".", child);
      else if (rule === true) define(values, key, value);
      else if (!isDisabledMapping(rule, value)) define(values, key, evaluate(rule, value, child, report, invalidYamlPaths));
    }
    for (const key of Object.keys(fields).sort(compare)) {
      if (Object.hasOwn(input, key)) continue;
      const rule = fields[key]!;
      const child = [...path, key];
      if (rule.default !== undefined) {
        if (!isDisabledMapping(rule, rule.default)) define(values, key, evaluate(rule, rule.default, child, report, invalidYamlPaths));
      } else if (rule.required === true) report("REQUIRED_FIELD", "A required field is missing: " + JSON.stringify(key) + ".", child);
    }
    for (const dependency of field.dependencies ?? []) {
      const when = [...path, ...dependency.when];
      const requires = [...path, ...dependency.requires];
      const trigger = at(values, dependency.when);
      if (invalidYamlPaths.has(pathKey(when)) || trigger === undefined ||
        (dependency.equals !== undefined && canonicalKey(trigger) !== canonicalKey(dependency.equals))) continue;
      if (at(values, dependency.requires) === undefined) {
        report("MISSING_DEPENDENCY", pathKey(dependency.when) + " requires " + pathKey(dependency.requires) + ".", when);
      }
    }
    return values;
  }
  if (type === "list" && Array.isArray(input)) {
    const items = field.items;
    return items === undefined ? input : input.map((value, i) => evaluate(items, value, [...path, String(i)], report, invalidYamlPaths));
  }
  if (
    (type === "boolean" && typeof input === "boolean") ||
    (type === "number" && typeof input === "number") ||
    (type === "positiveInteger" && typeof input === "number" && Number.isSafeInteger(input) && input > 0) ||
    (type === "string" && typeof input === "string") ||
    (type === "relativePath" && typeof input === "string" && portablePath(input)) ||
    (type === "directoryAddress" && typeof input === "string" && canonicalDirectory(input)) ||
    (type === "glob" && typeof input === "string" && portableGlob(input))
  ) return input;
  if (type === "httpOrigin" && typeof input === "string") {
    const origin = httpOrigin(input);
    if (origin !== undefined) return origin;
  }
  report("INVALID_FIELD", type === "mapping" && field.disableable === true
    ? "Expected a configuration mapping or false."
    : "Expected a configuration value of type " + type + ".", path);
  return input;
}

function parseAndEvaluate(source: string, schema: Schema): { values?: Values; nodes: Index; problems: Problem[] } {
  const nodes: Index = new Map();
  const problems: Problem[] = [];
  const invalidPaths = new Set<string>();
  const counter = new LineCounter();
  const coordinates = (offset: number): Coordinates => {
    const position = counter.linePos(offset);
    return position.line > 0 && position.col > 0 ? { line: position.line, column: position.col } : { ...start };
  };
  const report: Report = (code, message, path) => {
    problems.push({ code, message, ...(nearest(nodes, path) ?? start) });
  };

  try {
    const yaml = parseDocument(source, {
      customTags: [], intAsBigInt: true, lineCounter: counter, merge: false,
      prettyErrors: false, resolveKnownTags: false, schema: "core",
      strict: true, uniqueKeys: true, version: "1.2",
    });
    for (const issue of [...yaml.errors, ...yaml.warnings].sort((a, b) => a.pos[0] - b.pos[0])) {
      problems.push({ code: issue.code, message: issue.message, ...coordinates(issue.pos[0]) });
    }
    if (yaml.directives.yaml.version !== "1.2") {
      problems.push({ code: "INVALID_YAML_VERSION", message: "Configuration must use YAML 1.2.", ...start });
    }
    let expansions = 0;
    let overLimit = false;
    const visiting = new Set<Node>();
    function visit(node: Node | null, path: Keys, inherited?: Coordinates, usePosition?: Coordinates): Value {
      const index = pathKey(path);
      const position = usePosition ?? (node?.range == null ? inherited ?? start : coordinates(node.range[0]));
      if (!nodes.has(index)) nodes.set(index, position);
      const invalid = (code: string, message: string): null => {
        invalidPaths.add(index);
        report(code, message, path);
        return null;
      };
      if (node === null) return null;
      if (isAlias(node)) {
        if (expansions >= 100) {
          if (overLimit) {
            invalidPaths.add(index);
            return null;
          }
          overLimit = true;
          return invalid("YAML_ALIAS_LIMIT", "YAML alias expansion exceeded 100.");
        }
        expansions += 1;
        const target = node.resolve(yaml);
        if (target === undefined) return invalid("YAML_ALIAS_UNRESOLVED", "A YAML alias does not have a preceding anchor.");
        if (visiting.has(target)) return invalid("YAML_ALIAS_CYCLE", "A YAML alias introduces a cycle.");
        return visit(target, path, position, position);
      }

      const kind = isMap(node) ? "mapping" : isSeq(node) ? "sequence" : "scalar";
      if (!coreTags[kind].has(node.tag)) invalid("INVALID_YAML_TAG", "Only YAML 1.2 Core tags are allowed.");
      visiting.add(node);
      try {
        if (isMap(node)) {
          const values: Values = {};
          for (const pair of node.items) {
            const key = pair.key;
            if (!isScalar(key) || !isText(key.value) || !coreTags.scalar.has(key.tag)) {
              const location = (key as Node | null)?.range?.[0];
              problems.push({ code: "INVALID_YAML_KEY", message: "Mapping keys must be literal strings.",
                ...(usePosition ?? (location === undefined ? position : coordinates(location))) });
              continue;
            }
            const keyPosition = usePosition ?? (key.range == null ? position : coordinates(key.range[0]));
            const child = [...path, key.value];
            if (key.value === "<<" && key.type === "PLAIN" && key.tag === undefined) {
              problems.push({ code: "YAML_MERGE_KEY", message: "YAML merge keys are not allowed.", ...keyPosition });
            }
            const value = visit(pair.value as Node | null, child, keyPosition, usePosition);
            if (!Object.hasOwn(values, key.value)) define(values, key.value, value);
          }
          return values;
        }
        if (isSeq(node)) {
          return node.items.map((item, i) => visit(item as Node | null, [...path, String(i)], position, usePosition));
        }
        if (isScalar(node)) {
          const value = node.value;
          if (value === null || typeof value === "boolean" || isText(value)) return value;
          if (typeof value === "bigint") {
            const integer = Number(value);
            if (Number.isSafeInteger(integer)) return integer;
            return invalid("UNSAFE_YAML_INTEGER", "An integer literal must be a safe integer.");
          }
          if (typeof value === "number" && Number.isFinite(value)) {
            // Explicit Core float tags can make the parser return a number
            // even when the literal has integer syntax.
            if (!Number.isSafeInteger(value) && /^[+-]?[0-9]+$/.test(node.source ?? "")) {
              return invalid("UNSAFE_YAML_INTEGER", "An integer literal must be a safe integer.");
            }
            return Object.is(value, -0) ? 0 : value;
          }
        }
        return invalid("INVALID_YAML_VALUE", "Expected a finite YAML 1.2 Core value with well-formed text.");
      } finally {
        visiting.delete(node);
      }
    }

    const root = yaml.contents === null ? null : visit(yaml.contents, []);
    if (!isMapping(root)) {
      report("INVALID_YAML_ROOT", "Configuration must be a YAML mapping.", []);
      return { nodes, problems };
    }
    const evaluated = evaluate(schema, root, [], report, invalidPaths);
    if (problems.length > 0 || !isMapping(evaluated)) return { nodes, problems };
    function indexDefaults(value: Value, path: Keys) {
      const index = pathKey(path);
      if (!nodes.has(index)) nodes.set(index, nearest(nodes, path) ?? start);
      if (Array.isArray(value)) value.forEach((child, i) => indexDefaults(child, [...path, String(i)]));
      else if (isMapping(value)) for (const [key, child] of Object.entries(value)) indexDefaults(child, [...path, key]);
    }
    indexDefaults(evaluated, []);
    return { nodes, values: evaluated, problems };
  } catch {
    report("INVALID_YAML", "The YAML document could not be fully evaluated.", []);
    return { nodes, problems };
  }
}

function nodeIdentity(document: string, path: Keys): string {
  return "node:" + JSON.stringify([document, path]);
}

export class ConfiguringConcept {
  readonly #documents = new Map<string, DocumentRecord>();

  constructor() {}

  load({ subject, source, schema }: { subject: string; source: string; schema: Schema }): {
    status: "accepted" | "invalid"; document: string; changed: boolean; problemCount: number;
  } {
    if (!isText(source)) throw new LoadInvalidSource();
    const normalized = normalizeSchema(schema);
    const document = "configuration:" + JSON.stringify(subject);
    const prior = this.#documents.get(subject);
    if (prior?.values !== undefined && prior.source === source && prior.schemaKey === normalized.schemaKey) {
      return { status: "accepted", document, changed: false, problemCount: 0 };
    }
    const outcome = parseAndEvaluate(source, normalized.schema);
    this.#documents.set(subject, { document, source, schemaKey: normalized.schemaKey, ...outcome });
    return { status: outcome.values === undefined ? "invalid" : "accepted",
      document, changed: true, problemCount: outcome.problems.length };
  }

  remove({ subject }: { subject: string }): { document: string } {
    const record = this.#documents.get(subject);
    if (record === undefined) throw new RemoveDocumentNotFound();
    this.#documents.delete(subject);
    return { document: record.document };
  }

  _accepted({ subject }: { subject: string }): { document: string; values: Values }[] {
    const record = this.#documents.get(subject);
    return record?.values === undefined ? [] : [{ document: record.document, values: structuredClone(record.values) }];
  }

  _value({ subject, path }: { subject: string; path: Keys }): { value: Value }[] {
    const segments = keys(path);
    if (segments === undefined) return [];
    const value = at(this.#documents.get(subject)?.values, segments);
    return value === undefined ? [] : [{ value: structuredClone(value) }];
  }

  _entries({ subject, path }: { subject: string; path: Keys }): { key: string; value: Value; node: string }[] {
    const record = this.#documents.get(subject);
    const segments = keys(path);
    if (record === undefined || segments === undefined) return [];
    const value = at(record.values, segments);
    return !isMapping(value) ? [] : Object.keys(value).sort(compare).map((key) => ({
      key, value: structuredClone(value[key]!), node: nodeIdentity(record.document, [...segments, key]),
    }));
  }

  _items({ subject, path }: { subject: string; path: Keys }): { index: number; value: Value; node: string }[] {
    const record = this.#documents.get(subject);
    const segments = keys(path);
    if (record === undefined || segments === undefined) return [];
    const value = at(record.values, segments);
    return !Array.isArray(value) ? [] : value.map((item, index) => ({
      index, value: structuredClone(item), node: nodeIdentity(record.document, [...segments, String(index)]),
    }));
  }

  _node({ subject, path }: { subject: string; path: Keys }): { node: string; line: number; column: number }[] {
    const record = this.#documents.get(subject);
    const segments = keys(path);
    if (record === undefined || segments === undefined) return [];
    const point = record.nodes.get(pathKey(segments));
    return point === undefined ? [] : [{ node: nodeIdentity(record.document, segments), ...point }];
  }

  _location({ subject, path }: { subject: string; path: Keys }): { line: number; column: number }[] {
    const record = this.#documents.get(subject);
    const segments = keys(path);
    if (record === undefined || segments === undefined) return [];
    const point = nearest(record.nodes, segments);
    return point === undefined ? [] : [point];
  }

  _problems({ subject }: { subject: string }): Problem[] {
    return (this.#documents.get(subject)?.problems ?? []).map((problem) => ({ ...problem }));
  }
}
