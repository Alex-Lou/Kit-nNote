import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppTheme } from "./app/theme";
import { isUpdateAvailable, openUpdate } from "./app/update";
import { CatFabArt, SleepingCat } from "./components/CatArt";
import { Icon } from "./components/Icon";
import { Sheet, SheetItem } from "./components/Sheet";
import { Toast, type ToastData } from "./components/Toast";
import { BackupError, notesToText, parseBackup, toBackup } from "./notes/backup";
import { pickFile, takeIncoming, type Incoming } from "./app/incoming";
import { shareFile } from "./app/share";
import { openBackupFile, saveBackupFile } from "./notes/backupFile";
import { NoteCard } from "./notes/NoteCard";
import { NoteEditor } from "./notes/NoteEditor";
import { backupIsDue, daysAgo } from "./notes/trash";
import { TrashSheet } from "./notes/TrashSheet";
import { allTags, filterNotes } from "./notes/search";
import { emptyNote, type Note, type NoteKind } from "./notes/types";
import { useNotes } from "./notes/useNotes";
import { baseName } from "./viewer/format";
import { FileViewer, type OpenedFile, type ViewerExit } from "./viewer/FileViewer";

type Editing = { note: Note; isNew: boolean } | null;

export default function App() {
  const { mode, toggle } = useAppTheme();
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastId = useRef(0);
  const notify = useCallback((message: string, extra?: Omit<ToastData, "id" | "message">) => {
    setToast({ id: ++toastId.current, message, ...extra });
  }, []);
  const clearToast = useCallback(() => setToast(null), []);

  const { notes, trash, state, save, remove, restore, purge, importNotes } = useNotes(
    useCallback((m: string) => notify(m, { tone: "error" }), [notify]),
  );

  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  // Opened once the menu's own Back entry is gone, so the two never cross.
  const trashAfterMenu = useRef(false);
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    if (trashAfterMenu.current) {
      trashAfterMenu.current = false;
      setTrashOpen(true);
    }
  }, []);
  const [lastBackup, setLastBackupState] = useState<number | null>(readLastBackup);
  const setLastBackup = (ts: number) => {
    setLastBackupState(ts);
    try {
      localStorage.setItem(LAST_BACKUP_KEY, String(ts));
    } catch {
      /* ignore: only the reminder is affected */
    }
  };
  const backupDue = state === "ready" && backupIsDue(lastBackup, notes.length);
  const [updateReady, setUpdateReady] = useState(false);

  // Once per launch, quietly: is a newer APK out?
  useEffect(() => {
    let alive = true;
    void isUpdateAvailable().then((yes) => alive && setUpdateReady(yes));
    return () => {
      alive = false;
    };
  }, []);

  const startUpdate = async () => {
    try {
      if (!(await openUpdate())) notify("Téléchargement lancé : ouvre le fichier pour installer");
    } catch (e) {
      console.error("[update] open failed", e);
      notify("Impossible d'ouvrir le téléchargement.", { tone: "error" });
    }
  };

  // A text file or some text sent from another app ("Ouvrir avec",
  // "Partager"): asked for once the notes are loaded, and each time the app
  // comes back to the front (the phone hands it over meanwhile).
  const [opened, setOpened] = useState<OpenedFile | null>(null);
  const ready = state === "ready";
  const showIncoming = useCallback(
    (inc: Incoming) => {
      if (inc.kind === "error") notify(inc.message, { tone: "error" });
      else if (inc.kind === "file") setOpened({ name: inc.name, mime: inc.mime, text: inc.text });
      else {
        const note = { ...emptyNote("text"), title: inc.subject.trim(), body: inc.text.trim() };
        save(note);
        setEditing({ note, isNew: false });
        notify("Nouvelle note avec le texte partagé");
      }
    },
    [save, notify],
  );
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const check = async () => {
      try {
        const inc = await takeIncoming();
        if (alive && inc) showIncoming(inc);
      } catch (e) {
        console.error("[incoming] failed", e);
      }
    };
    void check();
    const onShow = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [ready, showIncoming]);

  const openFile = async () => {
    try {
      const picked = await pickFile();
      if (picked) showIncoming(picked);
    } catch (e) {
      console.error("[open] failed", e);
      notify("Impossible d'ouvrir un fichier.", { tone: "error" });
    }
  };

  const openedBackup = useMemo(() => {
    if (!opened) return null;
    try {
      return parseBackup(opened.text);
    } catch {
      return null;
    }
  }, [opened]);

  const closeViewer = useCallback(
    (exit: ViewerExit) => {
      const file = opened;
      setOpened(null);
      if (!file || !exit) return;
      if ("restore" in exit) {
        if (!openedBackup) return;
        const count = importNotes(openedBackup);
        notify(restoredMessage(count));
        return;
      }
      const note = { ...emptyNote("text"), title: baseName(file.name), body: exit.keep };
      save(note);
      setEditing({ note, isNew: false });
      notify("Gardé dans tes notes");
    },
    [opened, openedBackup, importNotes, save, notify],
  );

  const tags = useMemo(() => allTags(notes), [notes]);
  const activeTag = tag !== null && tags.includes(tag) ? tag : null;
  const shown = useMemo(() => filterNotes(notes, { query, tag: activeTag }), [notes, query, activeTag]);
  const pinned = shown.filter((n) => n.pinned);
  const others = shown.filter((n) => !n.pinned);

  const create = (kind: NoteKind) => {
    const note = emptyNote(kind);
    if (activeTag) note.tags = [activeTag];
    setEditing({ note, isNew: true });
  };

  const onDelete = useCallback(
    (note: Note) => {
      const undo = remove(note);
      notify("Note mise à la corbeille", { action: { label: "Annuler", run: undo } });
    },
    [remove, notify],
  );
  // A saved note that was emptied: it goes to the trash as it was last saved
  // (not empty), with a way back — never silently.
  const onDiscard = useCallback(
    (note: Note) => {
      const saved = notes.find((n) => n.id === note.id) ?? note;
      const undo = remove(saved);
      notify("Note vide mise à la corbeille", { action: { label: "Annuler", run: undo } });
    },
    [notes, remove, notify],
  );
  const closeEditor = useCallback(() => setEditing(null), []);

  const exportNotes = async () => {
    try {
      const day = new Date().toISOString().slice(0, 10);
      if (await saveBackupFile(`kit-nnote-${day}.json`, toBackup(notes))) {
        setLastBackup(Date.now());
        notify(`${notes.length} note${notes.length > 1 ? "s" : ""} sauvegardée${notes.length > 1 ? "s" : ""}`);
      }
    } catch (e) {
      console.error("[backup] export failed", e);
      notify("La sauvegarde a échoué.", { tone: "error" });
    }
  };

  const exportText = async () => {
    try {
      const day = new Date().toISOString().slice(0, 10);
      await shareFile(notesToText(notes), `kit-nnote-${day}.txt`);
    } catch (e) {
      console.error("[backup] text export failed", e);
      notify("Impossible de partager le fichier texte.", { tone: "error" });
    }
  };

  const importFile = async () => {
    try {
      const text = await openBackupFile();
      if (text === null) return;
      const count = importNotes(parseBackup(text));
      notify(restoredMessage(count));
    } catch (e) {
      console.error("[backup] import failed", e);
      notify(e instanceof BackupError ? e.message : "Impossible de lire ce fichier.", { tone: "error" });
    }
  };

  const section = (label: string, list: Note[]) => (
    <section className="mt-4">
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</h2>
      <div className="columns-2 gap-3 sm:columns-3">
        {list.map((n) => (
          <NoteCard key={n.id} note={n} onOpen={() => setEditing({ note: n, isNew: false })} />
        ))}
      </div>
    </section>
  );

  return (
    <div className="min-h-full">
      <header className="glass sticky top-0 z-20 border-x-0 border-t-0 pt-safe">
        <div className="mx-auto max-w-content px-4 pb-3 pt-2">
          <div className="flex items-center gap-1">
            <h1 className="flex-1 font-display text-3xl font-bold">
              <span className="text-grad pr-1">Kit-nNote</span>
            </h1>
            <button type="button" onClick={() => void openFile()} aria-label="Ouvrir un fichier" className="icon-btn">
              <Icon name="folder" />
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-label={
                mode === "wuos" ? "Thème de WuOS ; passer au thème nuit" : mode === "neo" ? "Passer au thème papier" : "Passer au thème nuit ou de WuOS"
              }
              className="icon-btn"
            >
              <Icon name={mode === "neo" ? "sun" : mode === "wuos" ? "moon" : "link"} />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={backupDue ? "Plus d'options (sauvegarde conseillée)" : "Plus d'options"}
              className="icon-btn relative"
            >
              <Icon name="more" />
              {backupDue && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-primary" />}
            </button>
          </div>

          <label className="mt-2 flex items-center gap-2 rounded-full border border-border bg-surface px-4">
            <Icon name="search" size={20} className="shrink-0 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher"
              aria-label="Rechercher dans les notes"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent py-2.5 outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche" className="-mr-2 icon-btn h-9 w-9">
                <Icon name="x" size={18} />
              </button>
            )}
          </label>

          {updateReady && (
            <button
              type="button"
              onClick={() => void startUpdate()}
              className="anim-fade mt-3 flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-primary active:scale-95"
            >
              <Icon name="download" size={14} strokeWidth={2.5} />
              Nouvelle version disponible
            </button>
          )}

          {tags.length > 0 && (
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              {[null, ...tags].map((t) => {
                const active = t === activeTag;
                return (
                  <button
                    key={t ?? "__all"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTag(t)}
                    className={`chip shrink-0 transition-colors ${
                      active ? "border-transparent bg-primary font-semibold text-primary-foreground" : "text-text-muted"
                    }`}
                  >
                    {t === null ? "Toutes" : `#${t}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-content px-3 pb-36">
        {state === "loading" && <p className="mt-16 text-center text-text-muted">Chargement…</p>}

        {state === "error" && (
          <p className="mt-16 px-6 text-center text-danger">
            Les notes n'ont pas pu être ouvertes. Ferme l'app et relance-la.
          </p>
        )}

        {state === "ready" && notes.length === 0 && (
          <div className="mt-10 flex flex-col items-center px-6 text-center">
            <SleepingCat className="w-full max-w-[20rem]" />
            <p className="mt-2 font-script text-4xl text-primary">Une page blanche…</p>
            <p className="mt-3 text-text-muted">Touche le + pour écrire ta première note.</p>
          </div>
        )}

        {state === "ready" && notes.length > 0 && shown.length === 0 && (
          <p className="mt-16 text-center text-text-muted">Aucune note ne correspond.</p>
        )}

        {pinned.length > 0 && section("Épinglées", pinned)}
        {others.length > 0 && section(pinned.length > 0 ? "Autres" : "Notes", others)}
      </main>

      {state === "ready" && (
        <div className="fixed bottom-0 right-0 z-20 flex flex-col items-center gap-3 p-5 pb-safe">
          <button
            type="button"
            onClick={() => create("checklist")}
            aria-label="Nouvelle liste à cocher"
            className="card grid h-12 w-12 place-items-center rounded-full text-accent active:scale-95"
          >
            <Icon name="list" />
          </button>
          <button
            type="button"
            onClick={() => create("text")}
            aria-label="Nouvelle note"
            className="mb-2 rounded-full transition-transform active:scale-95"
          >
            <CatFabArt />
          </button>
        </div>
      )}

      {editing && (
        <NoteEditor
          key={editing.note.id}
          initial={editing.note}
          isNew={editing.isNew}
          knownTags={tags}
          onSave={save}
          onDelete={onDelete}
          onDiscard={onDiscard}
          onClose={closeEditor}
          notify={notify}
        />
      )}

      <Sheet open={menuOpen} onClose={closeMenu} title="Sauvegarde et corbeille">
        {(close) => (
          <>
            <SheetItem
              icon={<Icon name="download" />}
              label="Exporter mes notes"
              hint={
                lastBackup === null
                  ? "Jamais fait : un fichier à garder en lieu sûr"
                  : `Dernière sauvegarde ${daysAgo(lastBackup)}`
              }
              highlight={backupDue}
              onClick={() => {
                close();
                void exportNotes();
              }}
            />
            <SheetItem
              icon={<Icon name="text" />}
              label="Partager en texte lisible"
              hint="Toutes les notes dans un fichier .txt (ne se restaure pas)"
              onClick={() => {
                close();
                void exportText();
              }}
            />
            <SheetItem
              icon={<Icon name="upload" />}
              label="Restaurer une sauvegarde"
              hint="Ajoute les notes du fichier, sans rien effacer"
              onClick={() => {
                close();
                void importFile();
              }}
            />
            <SheetItem
              icon={<Icon name="trash" />}
              label={trash.length ? `Corbeille (${trash.length})` : "Corbeille"}
              hint="Les notes supprimées, gardées 30 jours"
              onClick={() => {
                trashAfterMenu.current = true;
                close();
              }}
            />
          </>
        )}
      </Sheet>

      {opened && (
        <FileViewer
          file={opened}
          backupCount={openedBackup ? openedBackup.length : null}
          onClose={closeViewer}
          notify={notify}
        />
      )}

      <TrashSheet
        open={trashOpen}
        onClose={() => setTrashOpen(false)}
        trash={trash}
        onRestore={(n) => {
          restore(n);
          notify("Note restaurée");
        }}
        onPurge={purge}
      />

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}

const LAST_BACKUP_KEY = "knote.lastBackup";

const restoredMessage = (count: number) =>
  count === 0 ? "Tout était déjà à jour" : `${count} note${count > 1 ? "s" : ""} restaurée${count > 1 ? "s" : ""}`;

/** When the notes were last exported (kept on this device, for the reminder). */
function readLastBackup(): number | null {
  try {
    const n = Number(localStorage.getItem(LAST_BACKUP_KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
