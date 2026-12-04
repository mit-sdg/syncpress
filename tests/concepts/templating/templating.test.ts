import { createHash } from "node:crypto";
import { expect, test } from "bun:test";
import { templating as registration } from "@concepts/templating/registry.ts";
import {
  DefineInvalidInput,
  EvaluateSourceInvalidInput,
  EvaluateTemplateInvalidPart,
  ForgetTemplateNotFound,
  TemplatingConcept,
  type TrustedPath,
} from "@concepts/templating/templating.ts";

const target = { subject: "page", part: "body", context: {}, trusted: [] };
const tree = (...names: string[]) => names.map((used) => ({ used }));
const excerpts = { wildcard: ["collections", "*", "*", "excerpt"] } as const;

function define(templating: TemplatingConcept, name: string, source: string) {
  const result = templating.define({ name, source });
  if (result.status !== "defined" || result.template === undefined) throw new Error(result.message);
  return result.template;
}

function failed(result: unknown, code: string, location: Record<string, unknown> = {}) {
  expect(result).toEqual({ status: "failed", code, message: expect.any(String), ...location });
}

test("date formats explicit instants but never substitutes the current date or time", () => {
  const templating = new TemplatingConcept();
  const source = '{{ value | date: "%s" }}';
  expect(templating.evaluateSource({ ...target, source, context: { value: "2020-02-29T00:00:00Z" } }))
    .toEqual({ status: "rendered", output: "1582934400" });
  for (const value of ["now", "today"]) {
    expect(templating.evaluateSource({ ...target, source, sourceName: "post.md", sourceLine: 12, context: { value } }))
      .toMatchObject({ status: "failed", code: "UNSUPPORTED_TEMPLATE", source: "post.md", line: 12 });
  }
  const template = define(templating, "clock.html", `{{ "now" | date: "%Y" }}`);
  expect(templating.evaluateTemplate({ ...target, template })).toMatchObject({ status: "failed", code: "UNSUPPORTED_TEMPLATE", source: "clock.html" });
});

test("defines, replaces and forgets names with a stable identity and exact digest rows", () => {
  expect(TemplatingConcept.length).toBe(0);
  const t = new TemplatingConcept();
  expect(t._template({ name: "page.html" })).toEqual([]);
  expect(t._template({ name: "\ud800" })).toEqual([]);
  expect(t._tree({ template: "unknown" })).toEqual([]);
  expect(t._subjectTree(target)).toEqual([]);
  expect(t._subjectTree({ ...target, part: "\ud800" })).toEqual([]);
  const name = "page.html";
  const source = "Hello";
  const first = t.define({ name, source });
  expect(first).toEqual({ status: "defined", template: expect.any(String), changed: true });
  const template = first.template!;
  expect(t.define({ name, source })).toEqual({ status: "defined", template, changed: false });
  expect(t._template({ name })).toEqual([{ template, digest: createHash("sha256").update(source).digest("hex") }]);
  expect(t._tree({ template })).toEqual([]);
  expect(t.define({ name, source: "Replacement" })).toEqual({ status: "defined", template, changed: true });
  expect(t.evaluateTemplate({ ...target, template })).toEqual({ status: "rendered", output: "Replacement" });
  expect(t.forget({ name })).toEqual({ template });
  expect(t._template({ name })).toEqual([]);
  expect(t._tree({ template })).toEqual([]);
  expect(t._subjectTree(target)).toEqual(tree(name));
  expect(() => t.forget({ name })).toThrow(ForgetTemplateNotFound);
  expect(() => t.forget({ name: "\ud800" })).toThrow(ForgetTemplateNotFound);
  expect(define(t, name, source)).toBe(template);
  expect(define(t, "page.html:", source)).not.toBe(template);
});

test("invalid input refusals leave definitions and successful trees intact", () => {
  const t = new TemplatingConcept();
  const template = define(t, "page", "Works");
  t.evaluateTemplate({ ...target, template });
  const before = t._template({ name: "page" });
  for (const input of [{ name: "", source: "ok" }, { name: "\ud800", source: "ok" }, { name: "page", source: "\ud800" }]) {
    expect(() => t.define(input)).toThrow(DefineInvalidInput);
  }
  for (const overrides of [{ part: "" }, { part: "\ud800" }, { source: "\ud800" }, { sourceName: "\ud800" }, ...[0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1].map((sourceLine) => ({ sourceLine }))]) {
    expect(() => t.evaluateSource({ ...target, source: "", ...overrides })).toThrow(EvaluateSourceInvalidInput);
  }
  for (const part of ["", "\ud800"]) {
    expect(() => t.evaluateTemplate({ ...target, part, template: "unknown" })).toThrow(EvaluateTemplateInvalidPart);
  }
  expect(t._template({ name: "page" })).toEqual(before);
  expect(t._subjectTree(target)).toEqual(tree("page"));
});

test("captures static depth-first trees, with successful snapshots isolated by subject and part", () => {
  const t = new TemplatingConcept();
  define(t, "shared", "C");
  define(t, "first", 'A{% render "shared" %}');
  define(t, "last", '{% render "shared" %}D');
  const source = '{% render "first" %}{% if false %}{% render "shared" %}{% endif %}{% render "last" %}';
  const template = define(t, "page.html", source);
  expect(t._tree({ template })).toEqual(tree("first", "shared", "last"));
  expect(t.evaluateSource({ ...target, source })).toEqual({ status: "rendered", output: "ACCD" });
  expect(t.evaluateSource({ ...target, source })).toEqual({ status: "rendered", output: "ACCD" });
  expect(t.evaluateTemplate({ ...target, part: "layout", template })).toEqual({ status: "rendered", output: "ACCD" });
  expect(t._subjectTree(target)).toEqual(tree("first", "shared", "last"));
  expect(t._subjectTree({ ...target, part: "layout" })).toEqual(tree("page.html", "first", "shared", "last"));
  define(t, "first", 'A{% render "new" %}');
  expect(t._tree({ template })).toEqual(tree("first", "new", "shared", "last"));
  t.forget({ name: "shared" });
  failed(t.evaluateTemplate({ ...target, template }), "USED_TEMPLATE_NOT_FOUND", { source: "first", line: 1, column: 2 });
  expect(t._subjectTree(target)).toEqual(tree("first", "shared", "last"));
  expect(t._subjectTree({ ...target, part: "layout" })).toEqual(tree("page.html", "first", "shared", "last"));
  expect(t._subjectTree({ ...target, subject: "other" })).toEqual([]);
  t.evaluateSource({ ...target, source: "No partials" });
  expect(t._subjectTree(target)).toEqual([]);
});

test("rejects unsupported constructs throughout the source without replacing a working definition", () => {
  const t = new TemplatingConcept();
  const template = define(t, "page", "Still here");
  const before = t._template({ name: "page" });
  for (const source of [
    '{% include "partial" %}', '{% layout "frame" %}', '{% cycle page.content, "other" %}',
    '{% render partial %}', '{% render "card-{{ kind }}" %}', '{% render "card" with page.data as item %}',
    '{% render "card" for page.items as item %}', '{% render "card", item %}', '{% render "card", item = page.data %}',
    '{% render "card", __proto__: page.data %}', '{% render "../card" %}', '{% render "./card" %}',
    '{% render "/card" %}', '{% render "" %}', '{{ collections[which].size }}',
    '{% if false %}{% assign item = page.data %}{{ item[which] }}{% endif %}',
  ]) {
    expect(t.define({ name: "page", source: `One\n${source}` })).toEqual({
      status: "invalid", code: "UNSUPPORTED_TEMPLATE", message: expect.any(String), line: 2, column: expect.any(Number),
    });
    expect(t._template({ name: "page" })).toEqual(before);
  }
  expect(t.evaluateTemplate({ ...target, template })).toEqual({ status: "rendered", output: "Still here" });
  failed(t.evaluateSource({ ...target, source: '{{ x[y] }}', sourceName: "body.md", sourceLine: 12 }),
    "UNSUPPORTED_TEMPLATE", { source: "body.md", line: 12, column: expect.any(Number) });
});

test("reports syntax errors as data with original coordinates and supports literal raw blocks", () => {
  const t = new TemplatingConcept();
  define(t, "page", "old");
  const before = t._template({ name: "page" });
  expect(t.define({ name: "page", source: "one\n{% if page.title %}" })).toEqual({
    status: "invalid", code: "TEMPLATE_SYNTAX", line: 2, column: 1, message: expect.stringContaining("not closed"),
  });
  expect(t.define({ name: "page", source: "{{ value | not_a_filter }}" })).toMatchObject({
    status: "invalid", code: "TEMPLATE_SYNTAX", message: expect.stringContaining("undefined filter"),
  });
  expect(t._template({ name: "page" })).toEqual(before);
  failed(t.evaluateSource({ ...target, source: "one\n{% if x %}", sourceLine: 5 }), "TEMPLATE_SYNTAX", { line: 6, column: 1 });
  expect(t.evaluateSource({ ...target, source: '{% raw %}{% include "untouched" %}{% endraw %}{{ posts[0]["title"] }}',
    context: { posts: [{ title: "<title>" }] },
  })).toEqual({ status: "rendered", output: '{% include "untouched" %}&lt;title&gt;' });
});

test("isolates render locals and escapes everything except explicitly authorized strings", () => {
  const t = new TemplatingConcept();
  define(t, "partial", "{{ value }}:{{ ordinary }}");
  const context = { page: { content: "<b>Hi & welcome</b>" }, ordinary: `<>&"'`, value: "unchanged" };
  const source = [
    "{{ ordinary }}", "{{ ordinary | raw }}", '{{ page["content"] }}', "{{ page.content | raw }}",
    "{% assign alias = page.content %}{{ alias }}", '{{ page.content | append: "!" }}',
    '{{ page.content | default: "fallback" }}',
    "{% capture captured %}{{ page.content }}{% endcapture %}{{ captured }}",
    '{% render "partial", value: page.content %}', "{{ value }}",
  ].join("|");
  const escaped = "&lt;b&gt;Hi &amp; welcome&lt;/b&gt;";
  const ordinary = "&lt;&gt;&amp;&#34;&#39;";
  expect(t.evaluateSource({ ...target, source, context, trusted: [["page", "content"]] })).toEqual({
    status: "rendered", output: [ordinary, ordinary, context.page.content, escaped, context.page.content,
      `${escaped}!`, escaped, escaped, `${context.page.content}:${ordinary}`, "unchanged"].join("|"),
  });
  expect(context.page.content).toBe("<b>Hi & welcome</b>");
});

test("echo escapes ordinary interpolation inside and outside liquid blocks", () => {
  const t = new TemplatingConcept();
  const context = { item: "<b>hello</b>", other: "<i>goodbye</i>" };
  const source = "{% echo item %}|{% liquid\n echo other\n%}";
  const escaped = "&lt;b&gt;hello&lt;/b&gt;|&lt;i&gt;goodbye&lt;/i&gt;";
  expect(t.evaluateSource({ ...target, context, source })).toEqual({ status: "rendered", output: escaped });
  expect(t.evaluateSource({ ...target, context, source, trusted: [["item"], ["other"]] })).toEqual({
    status: "rendered", output: "<b>hello</b>|<i>goodbye</i>",
  });
  expect(t.evaluateSource({ ...target, context, trusted: [["item"]], source: "{% echo item | raw %}" })).toEqual({
    status: "rendered", output: "&lt;b&gt;hello&lt;/b&gt;",
  });
});

test("property-taking filters require static selectors even in unreachable branches", () => {
  const t = new TemplatingConcept();
  const context = { rows: [{ title: "Entry" }], which: "title", wanted: "Entry" };
  for (const source of [
    '{{ rows | map: "title" | first }}',
    '{{ rows | where: "title", wanted | map: "title" | first }}',
    `{{ rows | where_exp: "row", "row['title'] == 'Entry'" | map: "title" | first }}`,
    '{{ rows | group_by_exp: "row", "row.title" | map: "name" | first }}',
    `{{ rows | group_by_exp: "row", "row.title | append: '!'" | map: "name" | first | remove: "!" }}`,
  ]) {
    expect(t.evaluateSource({ ...target, context, source })).toEqual({ status: "rendered", output: "Entry" });
  }
  const sources = [
    "{{ rows | map: which | first }}",
    "{% if false %}{% assign picked = rows | map: which %}{% endif %}",
    "{% liquid\n if false\n echo rows | map: which | first\n endif\n%}",
    "{{ rows | where: which, 'Entry' | first }}",
    "{{ rows | sort: which | first }}",
    '{{ rows | where_exp: "row", "row[which] == \'Entry\'" }}',
    '{{ rows | group_by_exp: "row", "row[which]" }}',
    '{{ rows | group_by_exp: "row", "row | map: which" }}',
    '{{ rows | group_by_exp: "row", "row.title | append: row[which]" }}',
    "{% if false %}{{ rows | group_by_exp: 'row', which }}{% endif %}",
  ];
  for (const source of sources) {
    expect(t.define({ name: "entry", source })).toMatchObject({ status: "invalid", code: "UNSUPPORTED_TEMPLATE" });
    expect(t.evaluateSource({ ...target, context, source })).toMatchObject({ status: "failed", code: "UNSUPPORTED_TEMPLATE" });
  }
});

test("a built-in filter cannot move trust to a derived value, including a selected collection member", () => {
  const t = new TemplatingConcept();
  expect(t.evaluateSource({
    ...target, context: { values: ["<b>HTML</b>"], cards: [{ html: "<b>HTML</b>" }] },
    trusted: [["values", "0"], ["cards", "0", "html"]],
    source: '{{ values | first }}|{{ values | last }}|{% assign copy = cards | reverse %}{{ copy[0].html }}|{{ cards | map: "html" | first }}',
  })).toEqual({ status: "rendered", output: Array(4).fill("&lt;b&gt;HTML&lt;/b&gt;").join("|") });
});

test("trusts only the targeted literal and wildcard paths and preserves the host context", () => {
  const t = new TemplatingConcept();
  const collections = { posts: [{ excerpt: "<b>One</b>", title: "<title>" }, { excerpt: null }, {}] };
  Object.defineProperty(collections, "__proto__", { enumerable: true, value: [{ excerpt: "<b>Proto</b>" }] });
  const context = { collections, data: { "a.b": { "": "<i>Literal</i>" }, "*": "<i>Star</i>" } };
  const source = [
    '{{ data["a.b"][""] }}{{ data["*"] }}',
    '{{ collections.posts[0].title }}',
    '{% for card in collections.posts %}{% if card.excerpt %}{{ card.excerpt }}{% else %}none{% endif %};{% endfor %}',
    '{{ collections["__proto__"][0].excerpt }}',
  ];
  expect(t.evaluateSource({ ...target, source: source.join(""), context, trusted: [excerpts, ["data", "a.b", ""], ["data", "*"]] })).toEqual({
    status: "rendered", output: "<i>Literal</i><i>Star</i>&lt;title&gt;<b>One</b>;none;none;<b>Proto</b>",
  });
  expect(collections.posts[0]!.excerpt).toBe("<b>One</b>");
});

test("normalizes invalid trusted paths and values without mutating the context or tree", () => {
  const t = new TemplatingConcept();
  const template = define(t, "initial", "Good");
  t.evaluateTemplate({ ...target, template });
  const context = { data: { count: 1 }, collections: { posts: [{ excerpt: 1 }] } };
  for (const path of [[], { wildcard: ["collections"] }, { wildcard: [] }, { ...excerpts, extra: true },
    Object.create(excerpts), new Proxy(excerpts, {})] as TrustedPath[]) {
    failed(t.evaluateSource({ ...target, source: "", context, trusted: [path] }), "INVALID_TRUSTED_PATH");
  }
  for (const path of [["data", "missing"], ["data", "count"], excerpts] as TrustedPath[]) {
    failed(t.evaluateSource({ ...target, source: "", context, trusted: [path] }), "INVALID_TRUSTED_VALUE");
    failed(t.evaluateTemplate({ ...target, template, context, trusted: [path] }), "INVALID_TRUSTED_VALUE", { source: "initial" });
  }
  const decorated = Object.assign([{ excerpt: "<p>Excerpt</p>" }], { extra: true });
  failed(t.evaluateSource({ ...target, source: "", context: { collections: { posts: decorated } }, trusted: [excerpts] }), "INVALID_TRUSTED_VALUE");
  expect(t._subjectTree(target)).toEqual(tree("initial"));
});

test("normalizes missing definitions and cycles with partial coordinates, not body offsets", () => {
  const t = new TemplatingConcept();
  failed(t.evaluateTemplate({ ...target, template: "unknown" }), "TEMPLATE_NOT_FOUND");
  failed(t.evaluateSource({ ...target, source: '{% render "missing" %}', sourceName: "body.md", sourceLine: 9 }),
    "USED_TEMPLATE_NOT_FOUND", { source: "body.md", line: 9, column: 1 });
  define(t, "middle", 'One\nTwo\n{% render "missing" %}');
  const root = define(t, "root", '{% render "middle" %}');
  failed(t.evaluateTemplate({ ...target, template: root }), "USED_TEMPLATE_NOT_FOUND", { source: "middle", line: 3, column: 1 });
  failed(t.evaluateSource({ ...target, source: '{% render "middle" %}', sourceName: "middle", sourceLine: 50 }),
    "USED_TEMPLATE_NOT_FOUND", { source: "middle", line: 3, column: 1 });
  const self = define(t, "self", 'First\n{% render "self" %}');
  failed(t.evaluateTemplate({ ...target, template: self }), "RECURSIVE_TEMPLATE", { source: "self", line: 2, column: 1 });
  define(t, "middle", 'First\n{% render "root" %}');
  failed(t.evaluateSource({ ...target, source: '{% render "root" %}' }), "RECURSIVE_TEMPLATE", { source: "middle", line: 2, column: 1 });
  expect(t._subjectTree(target)).toEqual([]);
});

test("lenient conditions and default do not mask undefined interpolation or other Liquid errors", () => {
  const t = new TemplatingConcept();
  const context = { page: { data: {} } };
  expect(t.evaluateSource({ ...target, context, source: [
    '{% if false %}no{% elsif page.data.subtitle %}no{% else %}hidden{% endif %}',
    '{% unless page.data.subtitle %}absent{% endunless %}', '{{ page.data.subtitle | default: "none" }}',
  ].join("|") })).toEqual({ status: "rendered", output: "hidden|absent|none" });
  failed(t.evaluateSource({ ...target, context, source: "First\n{{ page.data.subtitle }}", sourceName: "doc.md", sourceLine: 20 }),
    "UNDEFINED_VARIABLE", { source: "doc.md", line: 21, column: expect.any(Number) });
  failed(t.evaluateSource({ ...target, context, source: "{% for item in page.data.items %}{{ item }}{% endfor %}" }),
    "UNDEFINED_VARIABLE", { line: 1, column: expect.any(Number) });
  define(t, "partial", "First\n{{ missing }}");
  const template = define(t, "root", '{% render "partial" %}');
  failed(t.evaluateTemplate({ ...target, template }), "UNDEFINED_VARIABLE", { source: "partial", line: 2, column: expect.any(Number) });
  const page = Object.defineProperty({}, "boom", { enumerable: true, get() { throw new Error("getter exploded"); } });
  failed(t.evaluateSource({ ...target, source: "One\n{{ page.boom }}", context: { page } }), "TEMPLATE_FAILED", { line: 2, column: expect.any(Number) });
});

test("registry maps only the declared refusals", () => {
  expect(registration.refusals).toEqual({
    DEFINE_INVALID_INPUT: DefineInvalidInput,
    FORGET_TEMPLATE_NOT_FOUND: ForgetTemplateNotFound,
    EVALUATE_SOURCE_INVALID_INPUT: EvaluateSourceInvalidInput,
    EVALUATE_TEMPLATE_INVALID_PART: EvaluateTemplateInvalidPart,
  });
  expect(registration.specification.actions.flatMap(({ refusals }) => refusals.map(({ code, message }) => [code, message]))).toEqual([
    ["DEFINE_INVALID_INPUT", new DefineInvalidInput().message],
    ["FORGET_TEMPLATE_NOT_FOUND", new ForgetTemplateNotFound().message],
    ["EVALUATE_SOURCE_INVALID_INPUT", new EvaluateSourceInvalidInput().message],
    ["EVALUATE_TEMPLATE_INVALID_PART", new EvaluateTemplateInvalidPart().message],
  ]);
});
