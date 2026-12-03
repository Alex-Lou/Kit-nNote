/**
 * Reading text files opened with Kit-nNote: guess the kind of text, clean it
 * up and structure it for display. Pure functions, no DOM: the viewer turns
 * the result into React elements, so nothing from a file is ever run or
 * inserted as HTML.
 */

export type TextFormat = "json" | "markdown" | "csv" | "xml" | "log" | "text";

export const FORMAT_LABELS: Record<TextFormat, string> = {
  json: "JSON",
  markdown: "Markdown",
  csv: "Tableau CSV",
  xml: "XML",
  log: "Journal",
  text: "Texte",
};

const extOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";

/** The file name without its extension, for a note title. */
export const baseName = (name: string) => name.replace(/\.[A-Za-z0-9]+$/, "").trim();

export function detectFormat(name: string, mime: string, text: string): TextFormat {
  const ext = extOf(name);
  const m = mime.toLowerCase();
  if (ext === "json" || m.includes("json")) return "json";
  if (ext === "md" || ext === "markdown" || m.includes("markdown")) return "markdown";
  if (ext === "csv" || ext === "tsv" || m.includes("csv") || m.includes("separated-values")) return "csv";
  if (ext === "xml" || m.includes("xml")) return "xml";
  if (ext === "log" || m.includes("log")) return "log";
  // No useful name or type: look at the content.
  const t = text.trimStart();
  if (t.startsWith("<?xml")) return "xml";
  if ((t.startsWith("{") || t.startsWith("[")) && prettyJson(text).ok) return "json";
  return "text";
}

/**
 * Tidy a text without changing what it says: Windows line ends, the
 * invisible BOM, spaces at the end of lines and piles of empty lines go.
 */
export function cleanText(text: string): string {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/\s+$/, "");
}

// ── JSON ────────────────────────────────────────────────────────────────

export type JsonResult = { ok: true; text: string } | { ok: false; error: string };

export function prettyJson(text: string): JsonResult {
  const src = cleanText(text);
  try {
    return { ok: true, text: JSON.stringify(JSON.parse(src), null, 2) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    let line = Number(msg.match(/line (\d+)/)?.[1]);
    const pos = msg.match(/position (\d+)/)?.[1];
    if (!line && pos !== undefined) line = src.slice(0, Number(pos)).split("\n").length;
    return { ok: false, error: line ? `JSON mal formé (vers la ligne ${line})` : "JSON mal formé" };
  }
}

export type JsonToken = { kind: "key" | "string" | "number" | "literal" | "punct" | "space"; text: string };

/** Split indented JSON into coloured pieces. */
export function tokenizeJson(pretty: string): JsonToken[] {
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(true|false|null)|([{}[\],:])|(\s+)/g;
  const out: JsonToken[] = [];
  for (const m of pretty.matchAll(re)) {
    if (m[1] !== undefined) {
      out.push({ kind: m[2] ? "key" : "string", text: m[1] });
      if (m[2]) out.push({ kind: "punct", text: m[2] });
    } else if (m[3] !== undefined) out.push({ kind: "number", text: m[3] });
    else if (m[4] !== undefined) out.push({ kind: "literal", text: m[4] });
    else if (m[5] !== undefined) out.push({ kind: "punct", text: m[5] });
    else out.push({ kind: "space", text: m[6] });
  }
  return out;
}

// ── CSV ─────────────────────────────────────────────────────────────────

/** Rows of a CSV file. The separator (, ; or tab) is guessed from the first
 *  line; quoted fields may hold separators, quotes ("") and line breaks. */
export function parseCsv(text: string): string[][] {
  const src = cleanText(text);
  const first = src.split("\n", 1)[0] ?? "";
  const count = (c: string) => first.split(c).length - 1;
  const sep = [",", ";", "\t"].reduce((best, c) => (count(c) > count(best) ? c : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === sep) {
      row.push(field.trim());
      field = "";
    } else if (c === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field.trim());
  rows.push(row);
  return rows.filter((r) => r.some((f) => f !== ""));
}

// ── XML ─────────────────────────────────────────────────────────────────

/** Indent XML, one tag per line; a tag holding only text stays on one line.
 *  Never fails: odd input just comes out less tidy. */
export function prettyXml(text: string): string {
  const tokens = cleanText(text).match(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]*>|[^<]+/g) ?? [];
  const lines: string[] = [];
  let depth = 0;
  const pad = () => "  ".repeat(Math.max(depth, 0));
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.startsWith("<")) {
      const t = tok.trim().replace(/\s+/g, " ");
      if (t) lines.push(pad() + t);
      continue;
    }
    const isClose = tok.startsWith("</");
    const isOpen = !isClose && !/^<[?!]/.test(tok) && !tok.endsWith("/>");
    // <name>text</name> on a single line.
    const text = tokens[i + 1];
    const close = tokens[i + 2];
    if (isOpen && text && !text.startsWith("<") && close?.startsWith("</") && !text.includes("\n\n")) {
      lines.push(pad() + tok + text.trim().replace(/\s+/g, " ") + close);
      i += 2;
      continue;
    }
    if (isClose) depth--;
    lines.push(pad() + tok.replace(/\s+/g, " "));
    if (isOpen) depth++;
  }
  return lines.join("\n");
}

// ── Logs ────────────────────────────────────────────────────────────────

export type LogLevel = "error" | "warn" | "info" | "debug" | "plain";

export function logLevel(line: string): LogLevel {
  if (/\b(ERROR|ERR|FATAL|SEVERE|CRITICAL|EXCEPTION)\b|^\s*E\//i.test(line)) return "error";
  if (/\b(WARN|WARNING)\b|^\s*W\//i.test(line)) return "warn";
  if (/\bINFO\b|^\s*I\//i.test(line)) return "info";
  if (/\b(DEBUG|TRACE|VERBOSE)\b|^\s*[DV]\//i.test(line)) return "debug";
  return "plain";
}

// ── Markdown (the common part) ──────────────────────────────────────────

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "bold" | "italic"; c: Inline[] }
  | { t: "link"; v: string; href: string };

export type ListItem = { depth: number; task: boolean | null; c: Inline[] };

export type Block =
  | { t: "heading"; level: number; c: Inline[] }
  | { t: "para"; c: Inline[] }
  | { t: "list"; ordered: boolean; items: ListItem[] }
  | { t: "quote"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "hr" }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|(?<!\w)__(.+?)__(?!\w)|\*([^*\s](?:[^*]*[^*\s])?)\*|(?<!\w)_([^_\s](?:[^_]*[^_\s])?)_(?!\w)|\[([^\]]+)\]\(([^)\s]+)\)/;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let rest = s;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push({ t: "text", v: rest });
      break;
    }
    if (m.index > 0) out.push({ t: "text", v: rest.slice(0, m.index) });
    if (m[1] !== undefined) out.push({ t: "code", v: m[1] });
    else if (m[2] !== undefined || m[3] !== undefined) out.push({ t: "bold", c: parseInline(m[2] ?? m[3]) });
    else if (m[4] !== undefined || m[5] !== undefined) out.push({ t: "italic", c: parseInline(m[4] ?? m[5]) });
    else out.push({ t: "link", v: m[6], href: m[7] });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => parseInline(c.trim()));

const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;

export function parseMarkdown(text: string): Block[] {
  const lines = cleanText(text).split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^\s*(```|~~~)/.test(line)) {
      const fence = line.trim().slice(0, 3);
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i++]);
      i++; // closing fence
      blocks.push({ t: "code", v: body.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      blocks.push({ t: "heading", level: h[1].length, c: parseInline(h[2]) });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ t: "hr" });
      i++;
      continue;
    }
    if (line.includes("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      blocks.push({ t: "table", head, rows });
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push({ t: "quote", c: parseInline(body.join(" ")) });
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: ListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].match(LIST_ITEM);
        if (m) {
          items.push({
            depth: Math.floor(m[1].replace(/\t/g, "  ").length / 2),
            task: m[3] === undefined ? null : m[3] !== " ",
            c: parseInline(m[4]),
          });
        } else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) {
          // A wrapped line of the item above.
          items[items.length - 1].c.push({ t: "text", v: " " }, ...parseInline(lines[i].trim()));
        } else break;
        i++;
      }
      blocks.push({ t: "list", ordered, items });
      continue;
    }
    const body: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|\s*>|\s*(```|~~~))/.test(lines[i]) &&
      !LIST_ITEM.test(lines[i])
    ) {
      body.push(lines[i++].trim());
    }
    blocks.push({ t: "para", c: parseInline(body.join(" ")) });
  }
  return blocks;
}

// ── Keeping it as a note ────────────────────────────────────────────────

function plainInline(c: Inline[]): string {
  return c
    .map((x) => {
      if ("c" in x) return plainInline(x.c);
      if (x.t === "link") return x.v === x.href ? x.v : `${x.v} (${x.href})`;
      return x.v;
    })
    .join("");
}

/** Markdown as clean readable text, without its marks: what a note shows. */
export function markdownToText(text: string): string {
  return parseMarkdown(text)
    .map((b) => {
      switch (b.t) {
        case "heading":
        case "para":
          return plainInline(b.c);
        case "quote":
          return `« ${plainInline(b.c)} »`;
        case "code":
          return b.v;
        case "hr":
          return "———";
        case "list": {
          let n = 0;
          return b.items
            .map((it) => {
              if (it.depth === 0) n++;
              const mark = it.task === null ? (b.ordered && it.depth === 0 ? `${n}.` : "•") : it.task ? "☑" : "☐";
              return `${"  ".repeat(it.depth)}${mark} ${plainInline(it.c)}`;
            })
            .join("\n");
        }
        case "table":
          return [b.head, ...b.rows].map((r) => r.map(plainInline).join(" · ")).join("\n");
      }
    })
    .join("\n\n");
}

/** The text a kept note gets: the tidied version of the file. */
export function textForNote(format: TextFormat, text: string): string {
  if (format === "json") {
    const r = prettyJson(text);
    return r.ok ? r.text : cleanText(text);
  }
  if (format === "xml") return prettyXml(text);
  if (format === "markdown") return markdownToText(text);
  return cleanText(text);
}
