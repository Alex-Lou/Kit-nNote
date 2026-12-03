//! Share some text as a .txt file through Android's share sheet (WhatsApp,
//! mail, Drive…). Only Android has one here: elsewhere the command reports
//! an error.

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

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("share")
        .invoke_handler(tauri::generate_handler![share_file])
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
