const COMMANDS: &[&str] = &["share_file", "take_incoming", "pick_file"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).android_path("android").build();
}
