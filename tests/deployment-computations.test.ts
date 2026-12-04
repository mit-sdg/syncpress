import { expect, test } from "bun:test";
import { TemplatingConcept } from "@concepts/templating/templating.ts";
import {
  atomFeedSource,
  cardAddress,
  cardSummary,
  cardTitle,
  feedEntryUpdated,
  paginationBodySource,
  redirectHtmlDocument,
  sitemapXmlSource,
  textOr,
} from "../src/compositions/deployment-computations.ts";

function render(source: string, context: Record<string, unknown>): string {
  const result = new TemplatingConcept().evaluateSource({ subject: "test", part: "deployment", source, context, trusted: [] });
  if (result.status !== "rendered" || result.output === undefined) throw new Error(result.message);
  return result.output;
}

test("redirect and sitemap projections preserve deterministic escaped documents", () => {
  expect(redirectHtmlDocument({ target: '/next/?a=1&b="two"', canonical: "https://example.test/next/?a=1&b=two" })).toBe(
    '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/next/?a=1&amp;b=&quot;two&quot;"><link rel="canonical" href="https://example.test/next/?a=1&amp;b=two"></head><body><p>Moved to <a href="/next/?a=1&amp;b=&quot;two&quot;">/next/?a=1&amp;b=&quot;two&quot;</a>.</p></body></html>\n',
  );
  expect(render(sitemapXmlSource(), { urls: [{ url: "https://example.test/?a=1&b=2" }, { url: "https://example.test/%01" }] })).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.test/?a=1&amp;b=2</loc></url><url><loc>https://example.test/%01</loc></url></urlset>\n',
  );
});

test("the generated pagination body uses canonical link text and escapes titles", () => {
  expect(render(paginationBodySource(), { items: [{ title: "A & B", url: "/a/?x=1&y=2" }] })).toBe(
    '<ul class="syncpress-pagination-items"><li><a href="/a/?x=1&amp;y=2">A &amp; B</a></li></ul>',
  );
});

test("Atom card projections accept only deterministic calendar dates and the template escapes supplied values", () => {
  const card = { url: "/post/", data: { title: "First <post>", date: "2026-08-01" }, excerpt: "<strong>Highlights & more</strong>" };
  expect(cardAddress({ card })).toBe("/post/");
  expect(cardTitle({ card })).toBe("First <post>");
  const updated = feedEntryUpdated({ card });
  expect(updated).toBe("2026-08-01T00:00:00Z");
  expect(feedEntryUpdated({ card: { data: { date: "2026-08-01T03:00:00+03:00" } } })).toBe("2026-08-01T00:00:00.000Z");
  for (const date of ["2026-02-31", "2026-08-01T03:00:00", "now"]) {
    expect(feedEntryUpdated({ card: { data: { date } } })).toBe("");
  }
  const xml = render(atomFeedSource(), {
    link: "https://example.test/docs/feeds/", title: "Notes", subtitle: "Updates & notes", updated,
    entries: [{ url: "https://example.test/docs/post/", title: cardTitle({ card }), updated, summary: cardSummary({ card }) }],
  });
  expect(xml).toContain("<subtitle>Updates &amp; notes</subtitle>");
  expect(xml).toContain("<title>First &lt;post&gt;</title>");
  expect(xml).toContain('<summary type="html">&lt;strong&gt;Highlights &amp; more&lt;/strong&gt;</summary>');
  expect(xml).toContain("<updated>2026-08-01T00:00:00Z</updated>");
});

test("Atom fallbacks preserve explicitly configured text, including empty text", () => {
  expect(textOr({ value: "", otherwise: "fallback" })).toBe("");
  expect(textOr({ value: null, otherwise: "fallback" })).toBe("fallback");
  expect(textOr({ value: 42, otherwise: "fallback" })).toBe("fallback");
  expect(cardTitle({ card: { data: { title: false } } })).toBe("Untitled page");
  expect(cardTitle({ card: { data: { title: "" } } })).toBe("");
  expect(cardSummary({ card: { excerpt: "<p>Excerpt</p>", data: { description: "description" } } })).toBe("<p>Excerpt</p>");
  expect(cardSummary({ card: { excerpt: "", data: { description: "description" } } })).toBe("");
  expect(cardSummary({ card: { excerpt: null, data: { description: "description" } } })).toBe("description");
  expect(cardSummary({ card: { data: { description: false } } })).toBe("");
  const xml = render(atomFeedSource(), {
    link: "https://example.test/feed.xml", title: "", subtitle: " ", updated: null,
    entries: [{ url: "https://example.test/post/", title: "", updated: "2026-08-01T00:00:00Z", summary: " " }],
  });
  expect(xml).toContain("<title></title><subtitle> </subtitle>");
  expect(xml).toContain('<summary type="html"> </summary>');
});
