import { createHash } from "node:crypto";
import { expect, test } from "bun:test";
import { ConvertingConcept, ConvertInvalidInput, ConvertProfileNotFound } from "@concepts/converting/converting.ts";
import { converting as registration } from "@concepts/converting/registry.ts";

const ALL_EXTENSIONS = ["tables", "footnotes", "strikethrough", "autolinks"];
const FEATURE_SOURCE = `| A |
| - |
| B |

Gone: ~~yes~~. Visit www.example.com. Note[^One].

[^one]: Foot note.
`;

function declared(result: ReturnType<ConvertingConcept["declareProfile"]>) {
  const { profile, changed } = result;
  if (result.status !== "declared" || profile === undefined || changed === undefined) throw new Error(result.detail);
  return { ...result, profile, changed };
}

function markdown(
  converting: ConvertingConcept,
  name: string,
  extensions: string[] = [],
  raw = true,
  headingIds = true,
) {
  return declared(converting.declareProfile({ name, kind: "markdown", extensions, raw, headingIds }));
}

function convert(converting: ConvertingConcept, input: Parameters<ConvertingConcept["convert"]>[0]) {
  const result = converting.convert(input);
  const { output, conversion } = result;
  if (result.status !== "converted" || output === undefined || conversion === undefined) throw new Error(result.detail);
  return { ...result, output, conversion };
}

function output(converting: ConvertingConcept, profile: string, source: string, subject = "page", part = "body") {
  return convert(converting, { subject, part, profile, source }).output;
}

test("its principle: explicit profiles convert cached, independent subject parts", () => {
  expect(ConvertingConcept.length).toBe(0);
  const converting = new ConvertingConcept();
  const declared = markdown(converting, "prose", ALL_EXTENSIONS);
  const body = convert(converting, {
    subject: "page",
    part: "body",
    profile: declared.profile,
    source: "# Notes\n\nBefore<!--more-->After",
  });
  const summary = convert(converting, {
    subject: "page",
    part: "excerpt",
    profile: declared.profile,
    source: "A *short* summary.",
  });

  expect(body.output).toBe('<h1 id="notes">Notes</h1>\n<p>Before<!--more-->After</p>\n');
  expect(body).toEqual({ status: "converted", conversion: expect.any(String), output: body.output });
  expect(summary.conversion).not.toBe(body.conversion);
  expect(converting._for({ subject: "page", part: "body" })[0]?.output).toBe(body.output);
  expect(converting._for({ subject: "page", part: "excerpt" })[0]?.output).toBe(summary.output);
  expect(
    converting.convert({
      subject: "page",
      part: "body",
      profile: declared.profile,
      source: "# Notes\n\nBefore<!--more-->After",
    }),
  ).toEqual(body);
});

test("tables are independent from every other optional Markdown extension", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "tables-only", ["tables"]).profile;
  const rendered = output(converting, profile, FEATURE_SOURCE);

  expect(rendered).toContain("<table>");
  expect(rendered).toContain("~~yes~~");
  expect(rendered).toContain("www.example.com");
  expect(rendered).not.toContain('href="http://www.example.com"');
  expect(rendered).toContain("Note[^One]");
  expect(rendered).toContain("[^one]: Foot note.");
});

test("footnotes are independent, case-insensitive, ordered, and backlink repeated references", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "footnotes-only", ["footnotes"]).profile;
  const rendered = output(
    converting,
    profile,
    `| A |
| - |
| B |

One[^NOTE], again[^note], undefined[^missing]. ~~plain~~ www.example.com

[^note]: First line
    continued

[^unused]: Hidden
`,
  );

  expect(rendered).not.toContain("<table>");
  expect(rendered).toContain("| A |");
  expect(rendered).toContain("~~plain~~");
  expect(rendered).not.toContain('href="http://www.example.com"');
  expect(rendered).toContain('id="fnref-note"');
  expect(rendered).toContain('id="fnref-note-2"');
  expect(rendered).toContain('id="fn-note"');
  expect(rendered).toContain("First line\ncontinued");
  expect(rendered).toContain("undefined[^missing]");
  expect(rendered).not.toContain("Hidden");
  expect(rendered).toContain('href="#fnref-note-2"');
});

test("footnote backlinks target distinct references even when labels resemble occurrence suffixes", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "notes", ["footnotes"]).profile;
  const rendered = output(converting, profile, "One[^a], again[^a], two[^a-2].\n\n[^a]: First\n\n[^a-2]: Second");
  const referenceIds = [...rendered.matchAll(/id="(fnref-[^"]+)" data-footnote-ref /g)].map((match) => match[1]);
  const backlinks = [...rendered.matchAll(/href="#(fnref-[^"]+)" data-footnote-backref /g)].map((match) => match[1]);
  expect(referenceIds).toHaveLength(3);
  expect(new Set(referenceIds).size).toBe(3);
  expect(backlinks).toEqual(referenceIds);
});

test("every footnote backlink targets a rendered reference, even with unused and nested definitions", () => {
  const c = new ConvertingConcept();
  const { profile } = markdown(c, "notes", ["footnotes"]);
  const html = output(c, profile, [
    "Start[^used].", "", "[^unused]: Hidden[^used]. Hidden too[^unused-child].",
    "[^unused-child]: Do not render this.", "[^nested]: Nested[^used].", "[^used]: Visible[^nested].",
  ].join("\n"));
  expect(html).not.toContain("Hidden");
  expect(html).not.toContain("unused-child");
  expect(Array.from(html.matchAll(/<li id="fn-([^"]+)"/g), (match) => match[1])).toEqual(["used", "nested"]);
  const references = Array.from(html.matchAll(/id="([^"]+)" data-footnote-ref\b/g), (match) => match[1]!);
  const backlinks = Array.from(html.matchAll(/href="#([^"]+)" data-footnote-backref\b/g), (match) => match[1]!);
  expect(references).toHaveLength(3);
  expect(backlinks.sort()).toEqual(references.sort());
});

test("strikethrough is independent from tables, footnotes, and autolinks", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "strike-only", ["strikethrough"]).profile;
  const rendered = output(converting, profile, FEATURE_SOURCE);

  expect(rendered).toContain("<del>yes</del>");
  expect(rendered).not.toContain("<table>");
  expect(rendered).not.toContain('href="http://www.example.com"');
  expect(rendered).toContain("Note[^One]");
});

test("bare autolinks are independent while angle autolinks remain base Markdown", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "links-only", ["autolinks"]).profile;
  const rendered = output(converting, profile, `${FEATURE_SOURCE}\n<https://example.org> contact@example.org`);

  expect(rendered).toContain('href="http://www.example.com"');
  expect(rendered).toContain('href="mailto:contact@example.org"');
  expect(rendered).toContain('href="https://example.org"');
  expect(rendered).not.toContain("<table>");
  expect(rendered).toContain("~~yes~~");
  expect(rendered).toContain("Note[^One]");
});

test("all optional Markdown extensions compose without enabling task lists", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "complete", ALL_EXTENSIONS).profile;
  const rendered = output(converting, profile, `${FEATURE_SOURCE}\n- [x] remains text\n- [X] upper case\n- [ ] unchecked`);

  expect(rendered).toContain("<table>");
  expect(rendered).toContain("<del>yes</del>");
  expect(rendered).toContain('href="http://www.example.com"');
  expect(rendered).toContain('class="footnotes"');
  expect(rendered).toContain("<li>[x] remains text</li>");
  expect(rendered).toContain("<li>[X] upper case</li>");
  expect(rendered).toContain("<li>[ ] unchecked</li>");
  expect(rendered).not.toContain('type="checkbox"');
});

test("raw HTML is copied only when the Markdown profile permits it", () => {
  const converting = new ConvertingConcept();
  const permissive = markdown(converting, "permissive", [], true).profile;
  const encoded = markdown(converting, "encoded", [], false).profile;
  const source = "Before <em>x</em>\n\n<script>alert(1)</script>";

  expect(output(converting, permissive, source, "raw", "true")).toBe(
    "<p>Before <em>x</em></p>\n<script>alert(1)</script>",
  );
  expect(output(converting, encoded, source, "raw", "false")).toBe(
    "<p>Before &lt;em&gt;x&lt;/em&gt;</p>\n&lt;script&gt;alert(1)&lt;/script&gt;",
  );
});

test("Markdown headings receive unique GitHub-style IDs unless disabled", () => {
  const converting = new ConvertingConcept();
  const enabled = markdown(converting, "with-heading-ids").profile;
  const disabled = markdown(converting, "without-heading-ids", [], true, false).profile;
  const source = [
    "# Hello, *world*!",
    "## Hello, world!",
    "### Café 東京",
    "#### Hello, world!",
  ].join("\n\n");

  expect(output(converting, enabled, source, "headings", "enabled")).toBe(
    '<h1 id="hello-world">Hello, <em>world</em>!</h1>\n' +
      '<h2 id="hello-world-1">Hello, world!</h2>\n' +
      '<h3 id="café-東京">Café 東京</h3>\n' +
      '<h4 id="hello-world-2">Hello, world!</h4>\n',
  );
  expect(output(converting, disabled, source, "headings", "disabled")).toBe(
    "<h1>Hello, <em>world</em>!</h1>\n" +
      "<h2>Hello, world!</h2>\n" +
      "<h3>Café 東京</h3>\n" +
      "<h4>Hello, world!</h4>\n",
  );
});

test("profile kind, not profile name, selects Markdown or verbatim", () => {
  const converting = new ConvertingConcept();
  const namedVerbatim = declared(converting.declareProfile({
    name: "markdown",
    kind: "verbatim",
    extensions: [],
    raw: true,
    headingIds: false,
  })).profile;
  const namedMarkdown = markdown(converting, "verbatim").profile;
  const source = "# {{ already_filled }}";

  expect(output(converting, namedVerbatim, source, "kinds", "verbatim")).toBe(source);
  expect(output(converting, namedMarkdown, source, "kinds", "markdown")).toBe(
    '<h1 id="-already_filled-">{{ already_filled }}</h1>\n',
  );
});

test("verbatim returns exact source and does not treat any marker as a separator", () => {
  const converting = new ConvertingConcept();
  const profile = declared(converting.declareProfile({ name: "html", kind: "verbatim", extensions: [], raw: true, headingIds: false })).profile;
  const source = "<p>Before</p><!--more--><p>{{ After }}</p>\r\n ";
  const result = convert(converting, { subject: "page", part: "html", profile, source });
  expect(result).toEqual({ status: "converted", conversion: expect.any(String), output: source });
  expect(converting._for({ subject: "page", part: "html" })).toEqual([
    { conversion: result.conversion, profile, output: source, digest: createHash("sha256").update(source).digest("hex") },
  ]);
});

test("tables preserve column alignment only when enabled", () => {
  const converting = new ConvertingConcept();
  const source = "| Left | Center | Right |\n| :--- | :---: | ---: |\n| 1 | 2 | 3 |\n";
  expect(output(converting, markdown(converting, "tables", ["tables"]).profile, source)).toContain(
    '<th align="left">Left</th>\n<th align="center">Center</th>\n<th align="right">Right</th>',
  );
  expect(output(converting, markdown(converting, "no-tables").profile, source)).toBe(`<p>${source.trimEnd()}</p>\n`);
});

test("base Markdown preserves soft breaks and angle autolinks without linking bare text", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "base").profile;
  expect(output(converting, profile, "one\ntwo https://example.org name@example.org <https://commonmark.test>")).toBe(
    '<p>one\ntwo https://example.org name@example.org <a href="https://commonmark.test">https://commonmark.test</a></p>\n',
  );
  const links = markdown(converting, "links", ["autolinks"]).profile;
  const rendered = output(converting, links, "`www.example.org` and [www.example.org](https://example.net)");
  expect(rendered).toBe('<p><code>www.example.org</code> and <a href="https://example.net">www.example.org</a></p>\n');
});

test("declarations normalize extension sets, clone observations, and report exact changes", () => {
  const converting = new ConvertingConcept();
  const supplied = ["autolinks", "tables"];
  const first = markdown(converting, "stable", supplied);
  supplied.length = 0;

  expect(first.changed).toBe(true);
  expect(first.profile).toBe(createHash("sha256").update(JSON.stringify(["stable", "markdown", ["tables", "autolinks"], true, true])).digest("hex"));
  expect(converting._profile({ name: "stable" })).toEqual([
    {
      profile: first.profile,
      kind: "markdown",
      extensions: ["tables", "autolinks"],
      raw: true,
      headingIds: true,
    },
  ]);
  expect(markdown(converting, "stable", ["tables", "autolinks"])).toEqual({
    status: "declared", profile: first.profile,
    changed: false,
  });

  const observed = converting._profile({ name: "stable" })[0]!.extensions;
  observed.push("footnotes");
  expect(converting._profile({ name: "stable" })[0]!.extensions).toEqual(["tables", "autolinks"]);

  const other = new ConvertingConcept();
  expect(markdown(other, "stable", ["autolinks", "tables"]).profile).toBe(first.profile);
});

test("invalid profiles are atomic and distinguish validation outcomes", () => {
  const converting = new ConvertingConcept();
  const original = markdown(converting, "prose", ["tables"]).profile;
  const previous = convert(converting, { subject: "page", part: "body", profile: original, source: "One" });
  const base = { name: "prose", kind: "markdown", extensions: [] as string[], raw: true, headingIds: false };
  const changeCases = [
    [{ kind: "rst" }, "UNSUPPORTED_PROFILE_KIND"],
    [{ kind: "rst", extensions: ["unknown"] }, "UNSUPPORTED_PROFILE_KIND"],
    [{ kind: "rst", extensions: null as unknown as string[] }, "INVALID_PROFILE"],
    [{ extensions: ["unknown"] }, "UNSUPPORTED_EXTENSION"],
    [{ extensions: ["tables", "tables"] }, "INVALID_PROFILE"],
    [{ extensions: ["unknown", "unknown"] }, "INVALID_PROFILE"],
    [{ extensions: new Array(1) }, "INVALID_PROFILE"],
    [{ extensions: Object.assign(["tables"], { extra: true }) }, "INVALID_PROFILE"],
    [{ extensions: Object.defineProperty(["tables"], 0, { get() { throw new Error("called"); } }) }, "INVALID_PROFILE"],
    [{ extensions: new Proxy(["tables"], {}) }, "INVALID_PROFILE"],
    [{ kind: "verbatim", extensions: ["tables"] }, "INCOMPATIBLE_PROFILE"],
    [{ kind: "verbatim", raw: false }, "INCOMPATIBLE_PROFILE"],
    [{ kind: "verbatim", headingIds: true }, "INCOMPATIBLE_PROFILE"],
    [{ name: "" }, "INVALID_PROFILE"],
    [{ name: "\ud800" }, "INVALID_PROFILE"],
    [{ raw: "yes" as unknown as boolean }, "INVALID_PROFILE"],
    [{ headingIds: "yes" as unknown as boolean }, "INVALID_PROFILE"],
  ] as const;
  for (const [change, code] of changeCases) {
    expect(converting.declareProfile({ ...base, ...change })).toEqual({
      status: "invalid", code, detail: expect.any(String),
    });
    expect(converting._profile({ name: "prose" })[0]?.profile).toBe(original);
    expect(converting._conversion({ conversion: previous.conversion })).toMatchObject([{ output: previous.output }]);
  }
});

test("replacing a profile revokes its identity and every conversion made with it", () => {
  const converting = new ConvertingConcept();
  const first = markdown(converting, "prose", [], true).profile;
  const converted = convert(converting, { subject: "page", part: "body", profile: first, source: "<b>raw</b>" });
  const secondSubject = convert(converting, { subject: "other", part: "summary", profile: first, source: "Another" });
  const changed = markdown(converting, "prose", [], false);

  expect(changed.changed).toBe(true);
  expect(changed.profile).not.toBe(first);
  expect(converting._conversion({ conversion: converted.conversion })).toEqual([]);
  expect(converting._conversion({ conversion: secondSubject.conversion })).toEqual([]);
  expect(converting._for({ subject: "page", part: "body" })).toEqual([]);
  expect(() => converting.convert({ subject: "page", part: "body", profile: first, source: "text" })).toThrow(
    ConvertProfileNotFound,
  );
  expect(output(converting, changed.profile, "<b>raw</b>")).toContain("&lt;b&gt;raw&lt;/b&gt;");

  const restored = markdown(converting, "prose", [], true);
  expect(restored.profile).toBe(first);
  expect(restored.changed).toBe(true);
});

test("conversion identities are stable, cache by exact slot/profile/source, and avoid delimiter collisions", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "prose").profile;
  const first = convert(converting, { subject: "a:b", part: "c", profile, source: "one" });
  const second = convert(converting, { subject: "a", part: "b:c", profile, source: "two" });

  expect(first.conversion).not.toBe(second.conversion);
  expect(converting._conversion({ conversion: first.conversion })).toEqual([{
    subject: "a:b",
    part: "c",
    profile,
    digest: createHash("sha256").update("one").digest("hex"),
    output: "<p>one</p>\n",
  }]);
  expect(converting._conversion({ conversion: second.conversion })[0]).toMatchObject({
    subject: "a",
    part: "b:c",
    output: "<p>two</p>\n",
  });

  const changed = convert(converting, { subject: "a:b", part: "c", profile, source: "changed" });
  expect(changed.conversion).toBe(first.conversion);
  expect(changed.output).toBe("<p>changed</p>\n");
  expect(converting._conversion({ conversion: first.conversion })[0]?.digest).toHaveLength(64);

  const other = new ConvertingConcept();
  const otherProfile = markdown(other, "prose").profile;
  expect(convert(other, { subject: "a:b", part: "c", profile: otherProfile, source: "changed" }).conversion).toBe(
    changed.conversion,
  );
});

test("failed Markdown leaves any previous conversion unchanged", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "notes", ["footnotes"]).profile;
  const previous = convert(converting, { subject: "page", part: "body", profile, source: "Before<!--more-->After" });
  const previousRecord = converting._for({ subject: "page", part: "body" });
  for (const [subject, source] of [
    ["page", "Use[^a].\n\n[^a]: One\n\n[^A]: Two\n"],
    ["new", "Use[^empty].\n\n[^empty]:\n"],
  ]) {
    expect(converting.convert({ subject, part: "body", profile, source })).toEqual({
      status: "failed", code: "CONVERSION_FAILED", detail: expect.any(String),
    });
  }
  expect(converting._for({ subject: "page", part: "body" })).toEqual(previousRecord);
  expect(converting._conversion({ conversion: previous.conversion })[0]?.output).toBe(previous.output);
  expect(converting._for({ subject: "new", part: "body" })).toEqual([]);
});

test("conversion input validation, unknown profiles, queries, and release are precise", () => {
  const converting = new ConvertingConcept();
  const profile = markdown(converting, "prose").profile;
  const body = convert(converting, { subject: "page", part: "body", profile, source: "Body" });
  converting.convert({ subject: "page", part: "summary", profile, source: "Summary" });
  converting.convert({ subject: "other", part: "body", profile, source: "Other" });

  expect(() => converting.convert({ subject: "page", part: "body", profile: "absent", source: "" })).toThrow(
    ConvertProfileNotFound,
  );
  for (const input of [{ part: "\ud800", source: "" }, { part: "body", source: "\ud800" }]) {
    expect(() => converting.convert({ subject: "page", profile, ...input })).toThrow(ConvertInvalidInput);
  }
  expect(converting._conversion({ conversion: body.conversion })[0]?.output).toBe(body.output);
  expect(converting._for({ subject: "page", part: "\ud800" })).toEqual([]);
  expect(converting._profile({ name: "\ud800" })).toEqual([]);
  expect(converting._profile({ name: "absent" })).toEqual([]);
  expect(converting._conversion({ conversion: "absent" })).toEqual([]);
  expect(converting._for({ subject: "absent", part: "body" })).toEqual([]);

  expect(converting.removeConversions({ subject: "page" })).toEqual({ subject: "page", count: 2 });
  expect(converting._conversion({ conversion: body.conversion })).toEqual([]);
  expect(converting._for({ subject: "other", part: "body" })).toHaveLength(1);
  expect(converting.removeConversions({ subject: "page" })).toEqual({ subject: "page", count: 0 });
  expect(converting._profile({ name: "prose" })).toHaveLength(1);
});

test("registry maps only convert refusals", () => {
  expect(registration.refusals).toEqual({
    CONVERT_PROFILE_NOT_FOUND: ConvertProfileNotFound,
    CONVERT_INVALID_INPUT: ConvertInvalidInput,
  });
});
