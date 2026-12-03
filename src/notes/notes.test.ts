import { describe, expect, it } from "vitest";
import { txtFileName } from "../app/share";
import { BackupError, mergeNotes, notesToText, parseBackup, toBackup } from "./backup";
import { allTags, filterNotes } from "./search";
import { convertKind, emptyNote, isBlank, normalizeTag, noteToText, type Note } from "./types";

const note = (patch: Partial<Note>): Note => ({ ...emptyNote("text", 1000), ...patch });

describe("filterNotes", () => {
  const a = note({ id: "a", title: "Courses", body: "pâtes, œufs", updatedAt: 1 });
  const b = note({ id: "b", title: "Été 2027", body: "Vacances", tags: ["voyage"], updatedAt: 3 });
  const c = note({ id: "c", title: "Idées", pinned: true, updatedAt: 2 });

  it("puts pinned notes first, then the most recently edited", () => {
    expect(filterNotes([a, b, c], { query: "", tag: null }).map((n) => n.id)).toEqual(["c", "b", "a"]);
  });

  it("ignores accents and case, and needs every word", () => {
    expect(filterNotes([a, b, c], { query: "ete", tag: null }).map((n) => n.id)).toEqual(["b"]);
    expect(filterNotes([a, b, c], { query: "PATES courses", tag: null }).map((n) => n.id)).toEqual(["a"]);
    expect(filterNotes([a, b, c], { query: "pates vacances", tag: null })).toEqual([]);
  });

  it("searches checklist items and tags", () => {
    const l = note({ id: "l", kind: "checklist", items: [{ id: "1", text: "Lait", done: false }] });
    expect(filterNotes([l, b], { query: "lait", tag: null }).map((n) => n.id)).toEqual(["l"]);
    expect(filterNotes([l, b], { query: "voyage", tag: null }).map((n) => n.id)).toEqual(["b"]);
  });

  it("filters by tag", () => {
    expect(filterNotes([a, b, c], { query: "", tag: "voyage" }).map((n) => n.id)).toEqual(["b"]);
    expect(allTags([a, b, c, note({ tags: ["achats", "voyage"] })])).toEqual(["achats", "voyage"]);
  });
});

describe("convertKind", () => {
  it("turns lines into items and back without losing text", () => {
    const t = note({ body: "lait\n\npain\n" });
    const l = convertKind(t, "checklist");
    expect(l.items.map((i) => i.text)).toEqual(["lait", "pain"]);
    expect(l.body).toBe("");
    expect(convertKind(l, "text").body).toBe("lait\npain");
  });
});

describe("isBlank / normalizeTag", () => {
  it("treats a note with only spaces or empty items as blank", () => {
    expect(isBlank(emptyNote("checklist"))).toBe(true);
    expect(isBlank(note({ body: "  \n" }))).toBe(true);
    expect(isBlank(note({ title: "x" }))).toBe(false);
  });
  it("normalizes tags", () => {
    expect(normalizeTag("  #Voyage ")).toBe("voyage");
    expect(normalizeTag("##")).toBe("");
  });
});

describe("backup", () => {
  it("round-trips notes", () => {
    const notes = [note({ id: "a", title: "A", tags: ["x"], pinned: true, color: "rose" })];
    expect(parseBackup(toBackup(notes))).toEqual(notes);
  });

  it("rejects files that are not a backup", () => {
    expect(() => parseBackup("not json")).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ app: "other", notes: [] }))).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ app: "kit-nnote", version: 99, notes: [] }))).toThrow(BackupError);
  });

  it("repairs broken fields and drops notes without an id", () => {
    const file = JSON.stringify({
      app: "kit-nnote",
      version: 1,
      notes: [
        { id: "ok", title: 42, color: "neon", kind: "weird", tags: ["#A", "a", 3], items: [{ text: "no id" }] },
        { title: "no id" },
      ],
    });
    const [n, ...rest] = parseBackup(file, 5);
    expect(rest).toEqual([]);
    expect(n).toMatchObject({ id: "ok", title: "", color: "none", kind: "text", tags: ["a"], items: [], createdAt: 5 });
  });

  it("merges by id, keeping the most recent version and never deleting", () => {
    const current = [note({ id: "a", title: "new", updatedAt: 10 }), note({ id: "b", title: "mine", updatedAt: 10 })];
    const incoming = [note({ id: "a", title: "old", updatedAt: 5 }), note({ id: "c", title: "theirs", updatedAt: 1 })];
    const { merged, changed } = mergeNotes(current, incoming);
    expect(changed.map((n) => n.id)).toEqual(["c"]);
    expect(merged.map((n) => `${n.id}:${n.title}`).sort()).toEqual(["a:new", "b:mine", "c:theirs"]);
  });
});

describe("noteToText", () => {
  it("gives the title then the text", () => {
    expect(noteToText(note({ title: " Idées ", body: "Pique-nique\n" }))).toBe("Idées\n\nPique-nique");
    expect(noteToText(note({ body: "Juste du texte" }))).toBe("Juste du texte");
  });
  it("writes a checklist as shown (to do, then done), skipping empty items", () => {
    const l = note({
      kind: "checklist",
      title: "Courses",
      items: [
        { id: "3", text: "Pain", done: true },
        { id: "1", text: "Lait", done: false },
        { id: "2", text: " ", done: false },
      ],
    });
    expect(noteToText(l)).toBe("Courses\n\n☐ Lait\n☑ Pain");
  });
});

describe("notesToText", () => {
  it("writes every note readably: pinned first, tags, date, lists", () => {
    const day = Date.UTC(2026, 11, 3, 12);
    const text = notesToText(
      [
        note({ id: "a", title: "Idées", body: "Pique-nique", updatedAt: day }),
        note({ id: "b", kind: "checklist", title: "Courses", pinned: true, tags: ["maison"], items: [{ id: "1", text: "Lait", done: true }], updatedAt: day }),
        note({ id: "c", title: "", body: "", updatedAt: day }),
      ],
      day,
    );
    expect(text.startsWith("Kit-nNote — 3 notes — exportées le 3 décembre 2026")).toBe(true);
    expect(text.indexOf("Courses")).toBeLessThan(text.indexOf("Idées")); // pinned first
    expect(text).toContain("Courses · épinglée · #maison");
    expect(text).toContain("☑ Lait");
    expect(text).toContain("modifiée le 3 décembre 2026");
    expect(text).toContain("(sans titre)");
    expect(text).toContain("(vide)");
  });
});

describe("txtFileName", () => {
  it("makes a safe .txt name from a title", () => {
    expect(txtFileName("Courses")).toBe("Courses.txt");
    expect(txtFileName(" a/b\\c: d?* ")).toBe("a b c d.txt");
    expect(txtFileName("../secret")).toBe("secret.txt");
    expect(txtFileName("   ")).toBe("note.txt");
    expect(txtFileName("x".repeat(100))).toBe("x".repeat(60) + ".txt");
  });
});
