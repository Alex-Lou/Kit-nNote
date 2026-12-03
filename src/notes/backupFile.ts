import { isTauri } from "@tauri-apps/api/core";

/**
 * Reading and writing the backup file. In the app, the system's own file
 * picker chooses where (on Android: Downloads, Drive…); the plugins can
 * write and read the content:// address it returns. In a plain browser
 * (dev preview) a download / file input stands in.
 *
 * Both return false when the user cancels.
 */

const FILES = {
  json: { filter: { name: "Sauvegarde Kit-nNote", extensions: ["json"] }, mime: "application/json" },
  txt: { filter: { name: "Texte", extensions: ["txt"] }, mime: "text/plain;charset=utf-8" },
};

export async function saveBackupFile(fileName: string, contents: string, kind: keyof typeof FILES = "json"): Promise<boolean> {
  if (!isTauri()) {
    const url = URL.createObjectURL(new Blob([contents], { type: FILES[kind].mime }));
    const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
  const { save } = await import("@tauri-apps/plugin-dialog");
  const { writeTextFile } = await import("@tauri-apps/plugin-fs");
  const path = await save({ defaultPath: fileName, filters: [FILES[kind].filter] }).catch(() => null);
  if (!path) return false;
  await writeTextFile(path, contents);
  return true;
}

export async function openBackupFile(): Promise<string | null> {
  if (!isTauri()) {
    return new Promise((resolve) => {
      const input = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) file.text().then(resolve, () => resolve(null));
        else resolve(null);
      };
      input.click();
    });
  }
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readTextFile } = await import("@tauri-apps/plugin-fs");
  // No extension filter: on Android, .json files are often not typed as such
  // and would be greyed out. The content is checked when parsing.
  const path = await open({ multiple: false, directory: false }).catch(() => null);
  if (!path) return null;
  return readTextFile(path);
}
