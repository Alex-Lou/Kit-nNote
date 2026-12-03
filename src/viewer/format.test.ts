import { describe, expect, it } from "vitest";
import {
  baseName,
  cleanText,
  detectFormat,
  logLevel,
  markdownToText,
  parseCsv,
  parseInline,
  parseMarkdown,
  prettyJson,
  prettyXml,
  textForNote,
  tokenizeJson,
} from "./format";

describe("detectFormat", () => {
  it("uses the extension, then the type, then the content", () => {
    expect(detectFormat("a.JSON", "", "")).toBe("json");
    expect(detectFormat("notes.md", "application/octet-stream", "")).toBe("markdown");
    expect(detectFormat("x", "text/csv", "")).toBe("csv");
    expect(detectFormat("x", "text/comma-separated-values", "")).toBe("csv");
    expect(detectFormat("x.xml", "", "")).toBe("xml");
    expect(detectFormat("app.log", "", "")).toBe("log");
    expect(detectFormat("x", "text/plain", ' {"a":1}')).toBe("json");
    expect(detectFormat("x", "text/plain", "{ pas du json")).toBe("text");
    expect(detectFormat("x", "text/plain", '<?xml version="1.0"?><a/>')).toBe("xml");
    expect(detectFormat("Courses.txt", "text/plain", "Lait")).toBe("text");
  });
  it("gives a title from the file name", () => {
    expect(baseName("Courses.txt")).toBe("Courses");
    expect(baseName("ma.liste.md")).toBe("ma.liste");
  });
});

describe("cleanText", () => {
  it("tidies without changing the words", () => {
    expect(cleanText("﻿\r\n\r\nUn  \r\ndeux\t\r\n\r\n\r\n\r\ntrois   \n\n")).toBe("Un\ndeux\n\ntrois");
    expect(cleanText("  indenté\nici")).toBe("  indenté\nici");
  });
});

describe("JSON", () => {
  it("indents valid JSON", () => {
    expect(prettyJson('{"a":[1,true,null],"b":"x"}')).toEqual({
      ok: true,
      text: '{\n  "a": [\n    1,\n    true,\n    null\n  ],\n  "b": "x"\n}',
    });
  });
  it("says where broken JSON breaks", () => {
    const r = prettyJson('{\n  "a": 1,\n  "b": \n}');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/^JSON mal formé/);
  });
  it("colours keys apart from values and keeps every character", () => {
    const pretty = '{\n  "k": "v\\"x",\n  "n": -1.5e3\n}';
    const toks = tokenizeJson(pretty);
    expect(toks.map((t) => t.text).join("")).toBe(pretty);
    expect(toks.find((t) => t.kind === "key")?.text).toBe('"k"');
    expect(toks.find((t) => t.kind === "string")?.text).toBe('"v\\"x"');
    expect(toks.find((t) => t.kind === "number")?.text).toBe("-1.5e3");
  });
});

describe("parseCsv", () => {
  it("guesses the separator and reads quoted fields", () => {
    expect(parseCsv('nom;prix\r\n"Pain; complet";2,5\n\n"Dit ""bonjour""";1\n')).toEqual([
      ["nom", "prix"],
      ["Pain; complet", "2,5"],
      ['Dit "bonjour"', "1"],
    ]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseCsv('a,b\n"deux\nlignes",x')).toEqual([
      ["a", "b"],
      ["deux\nlignes", "x"],
    ]);
  });
});

describe("prettyXml", () => {
  it("indents, keeping short text on the tag's line", () => {
    expect(prettyXml('<?xml version="1.0"?><liste><item id="1">Lait</item><vide/><!-- note --></liste>')).toBe(
      '<?xml version="1.0"?>\n<liste>\n  <item id="1">Lait</item>\n  <vide/>\n  <!-- note -->\n</liste>',
    );
  });
  it("never fails on broken XML", () => {
    expect(() => prettyXml("</a></b><c")).not.toThrow();
  });
});

describe("logLevel", () => {
  it("spots the usual levels", () => {
    expect(logLevel("2026-12-03 ERROR boom")).toBe("error");
    expect(logLevel("E/AndroidRuntime: crash")).toBe("error");
    expect(logLevel("[WARN] disk")).toBe("warn");
    expect(logLevel("INFO started")).toBe("info");
    expect(logLevel("D/Tag: x")).toBe("debug");
    expect(logLevel("rien de spécial")).toBe("plain");
  });
});

describe("Markdown", () => {
  it("reads inline styles, leaving snake_case alone", () => {
    expect(parseInline("un **gras** et *penché*, `code`, [lien](https://x.fr) mon_fichier_txt")).toEqual([
      { t: "text", v: "un " },
      { t: "bold", c: [{ t: "text", v: "gras" }] },
      { t: "text", v: " et " },
      { t: "italic", c: [{ t: "text", v: "penché" }] },
      { t: "text", v: ", " },
      { t: "code", v: "code" },
      { t: "text", v: ", " },
      { t: "link", v: "lien", href: "https://x.fr" },
      { t: "text", v: " mon_fichier_txt" },
    ]);
  });

  it("reads the common blocks", () => {
    const md = [
      "# Titre",
      "",
      "Un paragraphe",
      "sur deux lignes.",
      "",
      "- [ ] à faire",
      "- [x] fait",
      "  - sous-point",
      "",
      "1. un",
      "2. deux",
      "",
      "> citation",
      "",
      "```js",
      "const a = 1;",
      "```",
      "",
      "---",
      "",
      "| a | b |",
      "|---|:-:|",
      "| 1 | 2 |",
    ].join("\n");
    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.t)).toEqual(["heading", "para", "list", "list", "quote", "code", "hr", "table"]);
    expect(blocks[1]).toEqual({ t: "para", c: [{ t: "text", v: "Un paragraphe sur deux lignes." }] });
    expect(blocks[2]).toMatchObject({
      ordered: false,
      items: [
        { depth: 0, task: false },
        { depth: 0, task: true },
        { depth: 1, task: null },
      ],
    });
    expect(blocks[3]).toMatchObject({ ordered: true });
    expect(blocks[5]).toEqual({ t: "code", v: "const a = 1;" });
    expect(blocks[7]).toMatchObject({ t: "table", rows: [[[{ v: "1" }], [{ v: "2" }]]] });
  });
});

describe("textForNote", () => {
  it("keeps the tidied version", () => {
    expect(textForNote("json", '{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(textForNote("json", "{cassé")).toBe("{cassé");
    expect(textForNote("text", "a  \r\n")).toBe("a");
  });
});

describe("markdownToText", () => {
  it("drops the marks and keeps the meaning", () => {
    const md = "# Vacances\n\nOn part **le 12**, voir [le plan](https://x.fr).\n\n- [x] Passeports\n- [ ] Crème\n  - petite\n\n1. un\n2. deux\n\n> Plantes !\n\n| Jour | Étape |\n|---|---|\n| 12 | Lyon |";
    expect(markdownToText(md)).toBe(
      "Vacances\n\nOn part le 12, voir le plan (https://x.fr).\n\n☑ Passeports\n☐ Crème\n  • petite\n\n1. un\n2. deux\n\n« Plantes ! »\n\nJour · Étape\n12 · Lyon",
    );
  });
});
