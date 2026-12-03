import { useMemo, useRef, useState, type ReactNode } from "react";
import { copyText } from "../app/clipboard";
import { useBackClose } from "../app/useBackClose";
import { Icon } from "../components/Icon";
import type { ToastData } from "../components/Toast";
import {
  FORMAT_LABELS,
  cleanText,
  detectFormat,
  logLevel,
  parseCsv,
  parseMarkdown,
  prettyJson,
  prettyXml,
  textForNote,
  tokenizeJson,
  type Block,
  type Inline,
  type LogLevel,
} from "./format";

export type OpenedFile = { name: string; mime: string; text: string };

/** What the viewer was closed with. */
export type ViewerExit = { keep: string } | { restore: true } | null;

/** Big files: only the start is laid out (the whole text is still kept). */
const MAX_ROWS = 500;
const MAX_LINES = 3000;

/**
 * A text file opened with Kit-nNote, tidied and laid out. Read only: the
 * file itself is never changed. It can be kept as a note, and a Kit-nNote
 * backup can be restored from here.
 */
export function FileViewer({
  file,
  backupCount,
  onClose,
  notify,
}: {
  file: OpenedFile;
  /** Notes in the file when it is a Kit-nNote backup. */
  backupCount: number | null;
  onClose: (exit: ViewerExit) => void;
  notify: (message: string, extra?: Omit<ToastData, "id" | "message">) => void;
}) {
  const format = useMemo(() => detectFormat(file.name, file.mime, file.text), [file]);
  const [raw, setRaw] = useState(false);
  // Leave first, then act: the editor must not open under the viewer's own
  // Back entry (see useBackClose).
  const exit = useRef<ViewerExit>(null);
  const close = useBackClose(true, () => onClose(exit.current));
  const leaveWith = (e: ViewerExit) => {
    exit.current = e;
    close();
  };

  const copy = async () => {
    try {
      await copyText(textForNote(format, file.text));
      notify("Texte copié");
    } catch (e) {
      console.error("[viewer] copy failed", e);
      notify("Impossible de copier.", { tone: "error" });
    }
  };

  return (
    <div className="anim-fade fixed inset-0 z-40 flex flex-col" style={{ background: "var(--app-bg)" }}>
      <header className="glass sticky top-0 z-10 border-x-0 border-t-0 pt-safe">
        <div className="mx-auto flex max-w-content items-center gap-1 px-2 py-1.5">
          <button type="button" onClick={close} aria-label="Retour" className="icon-btn">
            <Icon name="chevronLeft" size={26} />
          </button>
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate font-semibold leading-tight">{file.name}</p>
            <p className="text-xs text-text-muted">{FORMAT_LABELS[format]} · lecture seule</p>
          </div>
          {format !== "text" && (
            <button
              type="button"
              onClick={() => setRaw((r) => !r)}
              aria-pressed={raw}
              className={`chip shrink-0 ${raw ? "border-transparent bg-primary font-semibold text-primary-foreground" : "text-text-muted"}`}
            >
              Source
            </button>
          )}
          <button type="button" onClick={() => void copy()} aria-label="Copier le texte" className="icon-btn">
            <Icon name="copy" />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-content px-4 pb-40 pt-4">
          {raw ? <Pre>{limitLines(file.text.replace(/\r\n?/g, "\n"))}</Pre> : <Formatted format={format} text={file.text} />}
        </div>
      </main>

      <div className="glass fixed inset-x-0 bottom-0 border-x-0 border-b-0 pb-safe">
        <div className="mx-auto flex max-w-content gap-2 px-4 py-3">
          {backupCount !== null && (
            <button
              type="button"
              onClick={() => leaveWith({ restore: true })}
              className="card flex-1 rounded-full px-4 py-3 text-sm font-semibold text-primary active:scale-95"
            >
              Restaurer {backupCount} note{backupCount > 1 ? "s" : ""}
            </button>
          )}
          <button
            type="button"
            onClick={() => leaveWith({ keep: textForNote(format, file.text) })}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground active:scale-95"
          >
            <Icon name="plus" size={18} strokeWidth={2.5} />
            Garder en note
          </button>
        </div>
      </div>
    </div>
  );
}

function limitLines(text: string): string {
  const lines = text.split("\n");
  if (lines.length <= MAX_LINES) return text;
  return `${lines.slice(0, MAX_LINES).join("\n")}\n\n… ${lines.length - MAX_LINES} lignes de plus (gardées si tu en fais une note)`;
}

const Pre = ({ children }: { children: ReactNode }) => (
  <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed">{children}</pre>
);

function Formatted({ format, text }: { format: ReturnType<typeof detectFormat>; text: string }) {
  switch (format) {
    case "json":
      return <JsonView text={text} />;
    case "markdown":
      return <MarkdownView text={text} />;
    case "csv":
      return <CsvView text={text} />;
    case "xml":
      return <XmlView text={text} />;
    case "log":
      return <LogView text={text} />;
    default:
      return <p className="whitespace-pre-wrap break-words leading-relaxed">{limitLines(cleanText(text))}</p>;
  }
}

const Problem = ({ children }: { children: ReactNode }) => (
  <p className="mb-3 rounded-token-sm border border-danger/40 px-3 py-2 text-sm text-danger">{children}</p>
);

// ── JSON ────────────────────────────────────────────────────────────────

const JSON_COLORS: Record<string, string> = {
  key: "text-primary",
  string: "text-accent",
  number: "text-accent-2",
  literal: "text-accent-2 font-semibold",
  punct: "text-text-muted",
  space: "",
};

function JsonView({ text }: { text: string }) {
  const result = useMemo(() => prettyJson(text), [text]);
  const tokens = useMemo(() => (result.ok ? tokenizeJson(limitLines(result.text)) : []), [result]);
  if (!result.ok) {
    return (
      <>
        <Problem>{result.error} : affiché tel quel.</Problem>
        <Pre>{limitLines(cleanText(text))}</Pre>
      </>
    );
  }
  return (
    <Pre>
      {tokens.map((t, i) => (
        <span key={i} className={JSON_COLORS[t.kind]}>
          {t.text}
        </span>
      ))}
    </Pre>
  );
}

// ── XML ─────────────────────────────────────────────────────────────────

function XmlView({ text }: { text: string }) {
  const parts = useMemo(() => limitLines(prettyXml(text)).split(/(<[^>]*>)/), [text]);
  return (
    <Pre>
      {parts.map((p, i) =>
        p.startsWith("<") ? (
          <span key={i} className={p.startsWith("<!--") ? "text-text-muted" : "text-primary"}>
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </Pre>
  );
}

// ── Logs ────────────────────────────────────────────────────────────────

const LOG_COLORS: Record<LogLevel, string> = {
  error: "text-danger font-semibold",
  warn: "text-accent-2",
  info: "",
  debug: "text-text-muted",
  plain: "",
};

function LogView({ text }: { text: string }) {
  const lines = useMemo(() => limitLines(cleanText(text)).split("\n"), [text]);
  return (
    <pre className="font-mono text-[12px] leading-relaxed">
      {lines.map((l, i) => (
        <div key={i} className={`whitespace-pre-wrap break-words ${LOG_COLORS[logLevel(l)]}`}>
          {l || " "}
        </div>
      ))}
    </pre>
  );
}

// ── CSV ─────────────────────────────────────────────────────────────────

function CsvView({ text }: { text: string }) {
  const rows = useMemo(() => parseCsv(text), [text]);
  if (rows.length === 0) return <p className="text-text-muted">Fichier vide.</p>;
  const [head, ...body] = rows;
  const shown = body.slice(0, MAX_ROWS);
  return (
    <>
      <p className="mb-2 text-xs text-text-muted">
        {body.length} ligne{body.length > 1 ? "s" : ""} · {head.length} colonne{head.length > 1 ? "s" : ""}
      </p>
      <div className="overflow-x-auto rounded-token-sm border border-border">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="bg-surface-2">
              {head.map((h, i) => (
                <th key={i} className="whitespace-nowrap border-b border-border px-3 py-2 text-left font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} className={i % 2 ? "bg-surface" : ""}>
                {head.map((_, j) => (
                  <td key={j} className="max-w-[16rem] whitespace-pre-wrap break-words border-b border-border/60 px-3 py-1.5 align-top">
                    {r[j] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {body.length > MAX_ROWS && (
        <p className="mt-2 text-xs text-text-muted">… {body.length - MAX_ROWS} lignes de plus (gardées si tu en fais une note)</p>
      )}
    </>
  );
}

// ── Markdown ────────────────────────────────────────────────────────────

function Inlines({ c }: { c: Inline[] }) {
  return (
    <>
      {c.map((x, i) => {
        switch (x.t) {
          case "code":
            return (
              <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">
                {x.v}
              </code>
            );
          case "bold":
            return (
              <strong key={i} className="font-semibold">
                <Inlines c={x.c} />
              </strong>
            );
          case "italic":
            return (
              <em key={i}>
                <Inlines c={x.c} />
              </em>
            );
          case "link":
            // Shown, not followed: the app opens no web page from a file.
            return (
              <span key={i} className="text-primary underline decoration-dotted underline-offset-2" title={x.href}>
                {x.v}
              </span>
            );
          default:
            return x.v;
        }
      })}
    </>
  );
}

const HEADING_SIZES = ["text-2xl", "text-xl", "text-lg", "text-base", "text-base", "text-sm"];

function MarkdownBlock({ b }: { b: Block }) {
  switch (b.t) {
    case "heading": {
      const Tag = `h${Math.min(b.level + 1, 6)}` as "h2";
      return (
        <Tag className={`mt-5 font-display font-semibold leading-tight first:mt-0 ${HEADING_SIZES[b.level - 1]}`}>
          <Inlines c={b.c} />
        </Tag>
      );
    }
    case "para":
      return (
        <p className="mt-3 leading-relaxed first:mt-0">
          <Inlines c={b.c} />
        </p>
      );
    case "quote":
      return (
        <blockquote className="mt-3 border-l-4 border-primary/50 pl-3 italic text-text-muted first:mt-0">
          <Inlines c={b.c} />
        </blockquote>
      );
    case "code":
      return (
        <pre className="mt-3 overflow-x-auto rounded-token-sm bg-surface-2 p-3 font-mono text-[13px] leading-relaxed first:mt-0">
          {b.v}
        </pre>
      );
    case "hr":
      return <hr className="my-5 border-border" />;
    case "list":
      return (
        <ul className="mt-3 space-y-1 first:mt-0">
          {b.items.map((it, i) => (
            <li key={i} className="flex gap-2 leading-relaxed" style={{ paddingLeft: `${it.depth * 1.25}rem` }}>
              <span className={`shrink-0 ${it.task ? "text-primary" : "text-text-muted"}`} aria-hidden="true">
                {it.task === null ? (b.ordered ? `${i + 1}.` : "•") : it.task ? "☑" : "☐"}
              </span>
              <span className={it.task ? "text-text-muted line-through" : ""}>
                <Inlines c={it.c} />
              </span>
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="mt-3 overflow-x-auto rounded-token-sm border border-border first:mt-0">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="bg-surface-2">
                {b.head.map((c, i) => (
                  <th key={i} className="border-b border-border px-3 py-2 text-left font-semibold">
                    <Inlines c={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className={i % 2 ? "bg-surface" : ""}>
                  {b.head.map((_, j) => (
                    <td key={j} className="border-b border-border/60 px-3 py-1.5 align-top">
                      <Inlines c={r[j] ?? []} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

function MarkdownView({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <article>
      {blocks.map((b, i) => (
        <MarkdownBlock key={i} b={b} />
      ))}
    </article>
  );
}
