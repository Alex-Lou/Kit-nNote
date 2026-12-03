//! WuOS, our launcher, on Android (contract v1, docs/famille.md in WuOS):
//! - `look`: its theme's colours and font names (`found: false` without it);
//! - `font`: one of its fonts ("text" or "digits"), base64;
//! - `update`: asks WuOS to update the app (`ok: false` without it).
//! Elsewhere there is no WuOS: nothing found, nothing done.

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

#[cfg(target_os = "android")]
mod android {
    use serde::Serialize;
    use tauri::{plugin::PluginHandle, Runtime};

    pub struct Wuos<R: Runtime>(pub PluginHandle<R>);

    #[derive(Serialize)]
    struct FontArgs<'a> {
        which: &'a str,
    }

    impl<R: Runtime> Wuos<R> {
        pub fn call(&self, name: &str) -> Result<serde_json::Value, String> {
            self.0.run_mobile_plugin::<serde_json::Value>(name, ()).map_err(|e| e.to_string())
        }

        pub fn font(&self, which: &str) -> Result<serde_json::Value, String> {
            self.0
                .run_mobile_plugin::<serde_json::Value>("font", FontArgs { which })
                .map_err(|e| e.to_string())
        }
    }
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn look<R: Runtime>(_app: tauri::AppHandle<R>, wuos: tauri::State<'_, android::Wuos<R>>) -> Result<serde_json::Value, String> {
    wuos.call("look")
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn look<R: Runtime>(_app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    Ok(serde_json::json!({ "found": false }))
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn font<R: Runtime>(_app: tauri::AppHandle<R>, wuos: tauri::State<'_, android::Wuos<R>>, which: String) -> Result<serde_json::Value, String> {
    wuos.font(&which)
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn font<R: Runtime>(_app: tauri::AppHandle<R>, which: String) -> Result<serde_json::Value, String> {
    let _ = which;
    Ok(serde_json::json!({}))
}

#[cfg(target_os = "android")]
#[tauri::command]
async fn update<R: Runtime>(_app: tauri::AppHandle<R>, wuos: tauri::State<'_, android::Wuos<R>>) -> Result<serde_json::Value, String> {
    wuos.call("update")
}

#[cfg(not(target_os = "android"))]
#[tauri::command]
async fn update<R: Runtime>(_app: tauri::AppHandle<R>) -> Result<serde_json::Value, String> {
    Ok(serde_json::json!({ "ok": false }))
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("wuos")
        .invoke_handler(tauri::generate_handler![look, font, update])
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                use tauri::Manager;
                let handle = _api.register_android_plugin("app.kitnnote.wuos", "WuosPlugin")?;
                _app.manage(android::Wuos(handle));
            }
            Ok(())
        })
        .build()
}
