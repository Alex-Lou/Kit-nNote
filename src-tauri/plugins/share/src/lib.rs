//! Sharing, both ways, on Android:
//! - `share_file`: share some text as a .txt file through the share sheet;
//! - `take_incoming`: the text file (or plain text) the app was opened with,
//!   once;
//! - `pick_file`: "Ouvrir un fichier", through Fold-Up when installed.
//! Elsewhere there is nothing to share, receive or pick.

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

#[cfg(target_os = "android")]
mod android {
    use serde::Serialize;
    use tauri::{plugin::PluginHandle, Runtime};

    pub struct Share<R: Runtime>(pub PluginHandle<R>);

    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct Args<'a> {
        text: &'a str,
        file_name: &'a str,
    }

    impl<R: Runtime> Share<R> {
        pub fn take_incoming(&self) -> Result<serde_json::Value, String> {
            self.0
                .run_mobile_plugin::<serde_json::Value>("takeIncoming", ())
                .map_err(|e| e.to_string())
        }

        pub async fn pick_file(&self) -> Result<serde_json::Value, String> {
            self.0
                .run_mobile_plugin_async::<serde_json::Value>("pickFile", ())
                .await
                .map_err(|e| e.to_string())
        }

        pub fn share_file(&self, text: &str, file_name: &str) -> Result<(), String> {
            self.0
                .run_mobile_plugin::<()>("shareFile", Args { text, file_name })
                .map_err(|e| e.to_string())
        }
    }
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn share_file<R: Runtime>(
    _app: tauri::AppHandle<R>,
    share: tauri::State<'_, android::Share<R>>,
    text: String,
    file_name: String,
) -> Result<(), String> {
    share.share_file(&text, &file_name)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn share_file<R: Runtime>(_app: tauri::AppHandle<R>, text: String, file_name: String) -> Result<(), String> {
    let _ = (text, file_name);
    Err("Le partage n'existe que sur Android.".into())
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn take_incoming<R: Runtime>(
    _app: tauri::AppHandle<R>,
    share: tauri::State<'_, android::Share<R>>,
) -> Result<serde_json::Value, String> {
    share.take_incoming()
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn take_incoming<R: Runtime>(_app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    Ok(serde_json::Value::Null)
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn pick_file<R: Runtime>(
    _app: tauri::AppHandle<R>,
    share: tauri::State<'_, android::Share<R>>,
) -> Result<serde_json::Value, String> {
    share.pick_file().await
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn pick_file<R: Runtime>(_app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    Ok(serde_json::Value::Null)
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("share")
        .invoke_handler(tauri::generate_handler![share_file, take_incoming, pick_file])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                use tauri::Manager;
                let handle = _api.register_android_plugin("app.kitnnote.share", "SharePlugin")?;
                _app.manage(android::Share(handle));
            }
            Ok(())
        })
        .build()
}
