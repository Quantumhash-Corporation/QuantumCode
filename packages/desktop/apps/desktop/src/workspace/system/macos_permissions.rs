//! Optional macOS runtime permission prompt for Full Disk Access and System & App Protection.
//! macOS requires the user to explicitly toggle these permissions in System Settings; this helper
//! detects missing access cleanly and offers shortcuts without ever bypassing system controls.

#[cfg(target_os = "macos")]
pub fn prompt_if_needed() {
    use std::io::ErrorKind;
    use std::path::PathBuf;
    use std::process::Command;
    use std::sync::atomic::{AtomicBool, Ordering};

    static PROMPTED: AtomicBool = AtomicBool::new(false);
    if PROMPTED.swap(true, Ordering::SeqCst) {
        return;
    }

    // Skip in headless/CI/non-interactive runs.
    if std::env::var_os("QUANTUMCODE_SKIP_PERM_PROMPT").is_some()
        || std::env::var_os("OPENCODE_DRIVE").is_some()
    {
        return;
    }

    let Some(home) = std::env::var_os("HOME").map(PathBuf::from) else {
        return;
    };

    // Standard read-only probe: macOS returns PermissionDenied when Full Disk Access is off.
    let probe = home.join("Library/Safari");
    let has_full_disk = match std::fs::read_dir(&probe) {
        Ok(_) => true,
        Err(err) if err.kind() == ErrorKind::NotFound => true,
        Err(err) if err.kind() == ErrorKind::PermissionDenied => false,
        Err(_) => true,
    };

    if has_full_disk {
        return;
    }

    std::thread::spawn(|| {
        let script = concat!(
            "display dialog \"QuantumCode Desktop works across your files, projects, and apps best with macOS permissions enabled.\\n\\n",
            "Choose a setting to open and enable access (completely optional):\" ",
            "with title \"QuantumCode Permissions\" ",
            "buttons {\"Not Now\", \"System & App Protection\", \"Full Disk Access\"} ",
            "default button \"Full Disk Access\""
        );
        let Ok(out) = Command::new("osascript").args(["-e", script]).output() else {
            return;
        };
        if !out.status.success() {
            return;
        }
        let reply = String::from_utf8_lossy(&out.stdout);
        if reply.contains("Full Disk Access") {
            let _ = Command::new("open")
                .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")
                .spawn();
        } else if reply.contains("System & App Protection") {
            let _ = Command::new("open")
                .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
                .spawn();
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub fn prompt_if_needed() {}
