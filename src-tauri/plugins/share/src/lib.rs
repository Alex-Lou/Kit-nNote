//! Share some text through Android's share sheet (Messages, mail, WhatsApp…).
//! Only Android has one here: elsewhere the command reports an error.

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
    struct Args<'a> {
        text: &'a str,
        title: &'a str,
    }

    impl<R: Runtime> Share<R> {
        pub fn share_text(&self, text: &str, title: &str) -> Result<(), String> {
            self.0
                .run_mobile_plugin::<()>("shareText", Args { text, title })
                .map_err(|e| e.to_string())
        }
    }
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn share_text<R: Runtime>(
    _app: tauri::AppHandle<R>,
    share: tauri::State<'_, android::Share<R>>,
    text: String,
    title: String,
) -> Result<(), String> {
    share.share_text(&text, &title)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn share_text<R: Runtime>(_app: tauri::AppHandle<R>, text: String, title: String) -> Result<(), String> {
    let _ = (text, title);
    Err("Le partage n'existe que sur Android.".into())
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("share")
        .invoke_handler(tauri::generate_handler![share_text])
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
