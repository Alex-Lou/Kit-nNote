const COMMANDS: &[&str] = &["look", "font", "update"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).android_path("android").build();
}
