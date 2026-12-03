const COMMANDS: &[&str] = &["share_file", "take_incoming"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).android_path("android").build();
}
