use tauri_plugin_sql::{Migration, MigrationKind};

/// Database file, inside the app's private data folder (never shared,
/// removed only when the app is uninstalled).
const DB_URL: &str = "sqlite:knote.db";

/// Schema history. Append only: never edit a migration that has shipped,
/// add a new one with the next version instead.
fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create notes",
        sql: include_str!("../migrations/001_notes.sql"),
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, migrations())
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_share::init())
        .plugin(tauri_plugin_wuos::init())
        .run(tauri::generate_context!())
        .expect("error while running Kit-nNote");
}
