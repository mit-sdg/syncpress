function isText(value: unknown): value is string {
  return typeof value === "string" && value.isWellFormed();
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown, otherwise = ""): string {
  return isText(value) ? value : otherwise;
}

export const textOr = ({ value, otherwise }: { value: unknown; otherwise: string }) => text(value, otherwise);

function htmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isXmlCharacter(codePoint: number): boolean {
  return codePoint === 0x9 || codePoint === 0xa || codePoint === 0xd ||
    (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
    (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
    codePoint >= 0x10000;
}

function validCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1]!;
}

function atomTimestamp(value: string): string | undefined {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (date !== null) {
    const [, years, months, days] = date;
    if (!validCalendarDate(Number(years), Number(months), Number(days))) return undefined;
    return `${value}T00:00:00Z`;
  }
  const timestamp = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (timestamp === null) return undefined;
  const [, years, months, days, hours, minutes, seconds, offset] = timestamp;
  if (
    !validCalendarDate(Number(years), Number(months), Number(days)) ||
    Number(hours) > 23 ||
    Number(minutes) > 59 ||
    Number(seconds) > 59 ||
    (offset !== "Z" && (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4, 6)) > 59))
  ) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? undefined : parsed.toISOString();
}

export function redirectHtmlDocument({ target: targetValue, canonical: canonicalValue }: { target: string; canonical: string }): string {
  const target = text(targetValue);
  const canonical = text(canonicalValue);
  const safeTarget = htmlEscape(target);
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${safeTarget}"><link rel="canonical" href="${htmlEscape(canonical)}"></head><body><p>Moved to <a href="${safeTarget}">${safeTarget}</a>.</p></body></html>\n`;
}

/** Fixed sources are evaluated with the same escaping policy as authored Liquid. */
export const sitemapXmlSource = () =>
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{% for entry in urls %}<url><loc>{{ entry.url }}</loc></url>{% endfor %}</urlset>\n';

// HTML escaping protects XML metacharacters but does not remove characters
// forbidden by XML 1.0. Use fixed Liquid replacements before interpolation.
const xmlLiteralReplacements = [...Array.from({ length: 32 }, (_, index) => index), 0xfffe, 0xffff]
  .filter((codePoint) => !isXmlCharacter(codePoint))
  .map((codePoint) => ` | replace: '${String.fromCodePoint(codePoint)}', '�'`).join("");
const xmlValue = (expression: string) => `{{ ${expression}${xmlLiteralReplacements} }}`;

export const atomFeedSource = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><id>{{ link }}</id><title>${xmlValue("title")}</title>{% if subtitle != "" %}<subtitle>${xmlValue("subtitle")}</subtitle>{% endif %}<updated>{{ updated | default: "1970-01-01T00:00:00Z" }}</updated><link href="{{ link }}"/>{% for entry in entries %}<entry><id>{{ entry.url }}</id><title>${xmlValue("entry.title")}</title><link href="{{ entry.url }}"/><updated>{{ entry.updated }}</updated>{% if entry.summary != "" %}<summary type="html">${xmlValue("entry.summary")}</summary>{% endif %}</entry>{% endfor %}</feed>\n`;

export const paginationBodySource = () =>
  '<ul class="syncpress-pagination-items">{% for item in items %}<li><a href="{{ item.url }}">{{ item.title | default: "Untitled page" }}</a></li>{% endfor %}</ul>';

export const cardAddress = ({ card }: { card: unknown }) => text(record(card).url);
export const cardTitle = ({ card }: { card: unknown }) => text(record(record(card).data).title, "Untitled page");
export const cardSummary = ({ card }: { card: unknown }) => {
  const entry = record(card);
  return text(entry.excerpt, text(record(entry.data).description));
};
export const feedEntryUpdated = ({ card }: { card: unknown }) => atomTimestamp(text(record(record(card).data).date)) ?? "";
