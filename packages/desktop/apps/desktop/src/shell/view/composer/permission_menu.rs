//! Local Permissions selector (`Ask` / `Auto` / `Full`).
//! - The pill button renders in `toolbar::trailing_inner` (immediately left of the Send button).
//! - The popup card renders in the root window overlay (`shell/view/mod.rs`) anchored directly
//!   above the pill via `cx.layout("perm-mode-trigger")`, so it is never clipped by the composer.

use std::cell::Cell;

use opencode_ui::palette::Pal;
use rune::{Color, Cx, El, TextStyle, Tx, col, el, icon, row, text};
use rune_theme_opencode::icons as ic;

use crate::App;

const LABEL_STYLE: TextStyle = TextStyle::new(12.0, 500.0).lh(16.0);
const TITLE_STYLE: TextStyle = TextStyle::new(13.0, 600.0).lh(18.0);
const DESC_STYLE: TextStyle = TextStyle::new(11.5, 400.0).lh(15.0);
const HEADER_STYLE: TextStyle = TextStyle::new(11.0, 600.0).lh(14.0);

const MENU_W: f32 = 340.0;
const MENU_H: f32 = 198.0;
const MENU_GAP: f32 = 10.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(super) enum Mode {
    Ask,
    Auto,
    Full,
}

impl Mode {
    fn label(self) -> &'static str {
        match self {
            Self::Ask => "Ask",
            Self::Auto => "Auto",
            Self::Full => "Full",
        }
    }

    fn description(self) -> &'static str {
        match self {
            Self::Ask => "Always ask before running commands.",
            Self::Auto => "Automatically decide if commands run.",
            Self::Full => "Run all commands without asking.",
        }
    }

    fn auto_accept(self) -> bool {
        matches!(self, Self::Full)
    }

    const ALL: [Self; 3] = [Self::Ask, Self::Auto, Self::Full];
}

thread_local! {
    static MODE: Cell<Mode> = const { Cell::new(Mode::Auto) };
    static OPEN: Cell<bool> = const { Cell::new(false) };
}

fn current_mode(s: &App) -> Mode {
    let m = MODE.get();
    if s.settings.auto_accept && m != Mode::Full {
        Mode::Full
    } else if !s.settings.auto_accept && m == Mode::Full {
        Mode::Auto
    } else {
        m
    }
}

pub(super) fn stamp(s: &App) -> (Mode, bool) {
    (current_mode(s), OPEN.get())
}

fn set_mode(s: &mut App, mode: Mode, tx: &mut Tx) {
    MODE.set(mode);
    OPEN.set(false);
    s.set_auto_accept(mode.auto_accept());
    tx.instant();
}

fn toggle_open(_s: &mut App, tx: &mut Tx) {
    OPEN.set(!OPEN.get());
    tx.instant();
}

fn close(_s: &mut App, tx: &mut Tx) {
    if OPEN.get() {
        OPEN.set(false);
        tx.instant();
    }
}

/// Compact pill button rendered inside the composer toolbar, immediately left of Send (`↑`).
pub(super) fn button(s: &App, p: &Pal) -> El {
    let active = current_mode(s);
    let open = OPEN.get();
    let is_full = active == Mode::Full;

    let accent = if is_full {
        Color::srgb(0x4F9CF9)
    } else if open {
        p.text
    } else {
        p.muted
    };

    let bg = if is_full {
        Color::srgb(0x2563EB).alpha(0.18)
    } else if open {
        p.hover
    } else {
        Color::TRANSPARENT
    };

    let trigger_icon = match active {
        Mode::Ask => &ic::LOCK,
        Mode::Auto => &ic::CIRCLE_CHECK,
        Mode::Full => &ic::WARNING,
    };

    row()
        .key("perm-mode-trigger")
        .h(26.0)
        .px(8.0)
        .gap(5.0)
        .radius(6.0)
        .center_y()
        .fill(bg)
        .hover(if is_full {
            Color::srgb(0x2563EB).alpha(0.28)
        } else {
            p.hover
        })
        .role("button")
        .label_static(active.label())
        .focusable(true)
        .child(icon(trigger_icon, 13.0).color(accent))
        .child(text(active.label()).font(LABEL_STYLE).color(accent))
        .child(icon(&ic::CHEVRON_DOWN, 12.0).color(accent.alpha(accent.a * 0.85)))
        .on_press(|s: &mut App, tx: &mut Tx| {
            toggle_open(s, tx);
        })
}

/// Root-level floating popover overlay, anchored cleanly above `perm-mode-trigger` with zero clipping.
pub(crate) fn overlay(s: &App, p: &Pal, cx: &Cx<App>) -> Option<El> {
    if !OPEN.get() {
        return None;
    }

    let active = current_mode(s);
    let (win_w, win_h) = cx.window_size();
    let trigger = cx.layout("perm-mode-trigger").unwrap_or([
        (win_w - 140.0).max(16.0),
        (win_h - 120.0).max(16.0),
        76.0,
        26.0,
    ]);

    // Align menu right edge to the trigger's right edge, floating cleanly above the trigger.
    let menu_x = (trigger[0] + trigger[2] - MENU_W).clamp(12.0, (win_w - MENU_W - 12.0).max(12.0));
    let above_y = trigger[1] - MENU_H - MENU_GAP;
    let menu_y = if above_y >= 12.0 {
        above_y
    } else {
        (trigger[1] + trigger[3] + MENU_GAP).min((win_h - MENU_H - 12.0).max(12.0))
    };

    let card_bg = if p.dark {
        Color::srgb(0x18181B)
    } else {
        Color::srgb(0xFFFFFF)
    };
    let card_border = if p.dark {
        Color::srgb(0xFFFFFF).alpha(0.11)
    } else {
        Color::srgb(0x000000).alpha(0.10)
    };
    let divider_color = if p.dark {
        Color::srgb(0xFFFFFF).alpha(0.07)
    } else {
        Color::srgb(0x000000).alpha(0.06)
    };

    let mut menu = col()
        .key("perm-mode-menu")
        .absolute(menu_x, menu_y)
        .w(MENU_W)
        .px(8.0)
        .py(8.0)
        .gap(2.0)
        .radius(12.0)
        .fill(card_bg)
        .border_sides([1.0, 1.0, 1.0, 1.0], card_border)
        .box_shadow(Pal::ring_out(card_border))
        .paint_order(210)
        .child(
            text("Local Permissions")
                .font(HEADER_STYLE)
                .color(p.muted)
                .px(10.0)
                .pt(4.0)
                .pb(6.0),
        )
        .child(el().w_full().h(1.0).fill(divider_color).mb(4.0));

    for mode in Mode::ALL {
        let selected = mode == active;
        let is_full = mode == Mode::Full;
        let row_icon = match mode {
            Mode::Ask => &ic::LOCK,
            Mode::Auto => &ic::CIRCLE_CHECK,
            Mode::Full => &ic::WARNING,
        };
        let row_accent = if is_full && selected {
            Color::srgb(0x4F9CF9)
        } else if selected {
            p.text
        } else {
            p.icon_muted
        };
        let row_bg = if selected {
            if is_full {
                Color::srgb(0x2563EB).alpha(0.14)
            } else {
                p.hover
            }
        } else {
            Color::TRANSPARENT
        };

        let option = row()
            .key(match mode {
                Mode::Ask => "perm-opt-ask",
                Mode::Auto => "perm-opt-auto",
                Mode::Full => "perm-opt-full",
            })
            .w_full()
            .px(10.0)
            .py(9.0)
            .gap(12.0)
            .radius(8.0)
            .center_y()
            .fill(row_bg)
            .hover(if is_full && selected {
                Color::srgb(0x2563EB).alpha(0.22)
            } else {
                p.hover
            })
            .role("button")
            .label_static(mode.label())
            .focusable(true)
            .child(icon(row_icon, 16.0).color(row_accent).shrink_by(0.0))
            .child(
                col()
                    .grow(1.0)
                    .shrink()
                    .min_w(0.0)
                    .gap(2.0)
                    .child(text(mode.label()).font(TITLE_STYLE).color(if is_full && selected { Color::srgb(0x60A5FA) } else { p.text }))
                    .child(text(mode.description()).font(DESC_STYLE).color(p.muted)),
            )
            .children(selected.then(|| icon(&ic::CHECK_SMALL, 16.0).color(row_accent).shrink_by(0.0)))
            .on_press(move |s: &mut App, tx: &mut Tx| {
                set_mode(s, mode, tx);
            });
        menu = menu.child(option);
    }

    // Transparent full-window dismiss backdrop behind the floating menu.
    let backdrop = el()
        .key("perm-mode-backdrop")
        .pin(Some(0.0), Some(0.0), Some(0.0), Some(0.0))
        .paint_order(200)
        .on_press(|s: &mut App, tx: &mut Tx| {
            close(s, tx);
        });

    Some(
        el().key("perm-mode-overlay")
            .pin(Some(0.0), Some(0.0), Some(0.0), Some(0.0))
            .paint_order(200)
            .child(backdrop)
            .child(menu),
    )
}
