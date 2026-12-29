//! Local Permissions selector (`Ask` / `Auto` / `Full`) rendered immediately to the left of the
//! composer's Send button (`toolbar::trailing_inner`).

use std::cell::Cell;

use opencode_ui::palette::Pal;
use rune::{Color, El, TextStyle, Tx, col, el, icon, row, text};
use rune_theme_opencode::icons as ic;

use crate::App;

const LABEL_STYLE: TextStyle = TextStyle::new(12.0, 500.0).lh(16.0);
const TITLE_STYLE: TextStyle = TextStyle::new(13.0, 500.0).lh(18.0);
const DESC_STYLE: TextStyle = TextStyle::new(11.5, 400.0).lh(15.0);
const HEADER_STYLE: TextStyle = TextStyle::new(11.0, 500.0).lh(14.0);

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
            Self::Ask => "Always ask before running any command.",
            Self::Auto => "Automatically decide if commands need permission.",
            Self::Full => "Run all commands without asking for permission.",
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

pub(super) fn button(s: &App, p: &Pal) -> El {
    let active = current_mode(s);
    let open = OPEN.get();
    let is_full = active == Mode::Full;

    let accent = if is_full {
        Color::srgb(0x3B82F6)
    } else if open {
        p.text
    } else {
        p.muted
    };

    let bg = if is_full {
        Color::srgb(0x3B82F6).alpha(0.14)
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

    let trigger = row()
        .key("perm-mode-trigger")
        .h(26.0)
        .px(8.0)
        .gap(5.0)
        .radius(6.0)
        .center_y()
        .fill(bg)
        .hover(if is_full { Color::srgb(0x3B82F6).alpha(0.22) } else { p.hover })
        .role("button")
        .label_static(active.label())
        .focusable(true)
        .child(icon(trigger_icon, 13.0).color(accent))
        .child(text(active.label()).font(LABEL_STYLE).color(accent))
        .child(icon(&ic::CHEVRON_DOWN, 12.0).color(accent.alpha(accent.a * 0.8)))
        .on_press(|s: &mut App, tx: &mut Tx| {
            toggle_open(s, tx);
        });

    if !open {
        return el().key("perm-mode-anchor").child(trigger);
    }

    let mut menu = col()
        .key("perm-mode-menu")
        .w(292.0)
        .px(6.0)
        .py(6.0)
        .gap(2.0)
        .radius(10.0)
        .fill(p.bg_base)
        .box_shadow(Pal::ring_out(p.ring))
        .pin(None, None, Some(0.0), Some(34.0))
        .paint_order(50)
        .child(
            text("Local Permissions")
                .font(HEADER_STYLE)
                .color(p.muted)
                .px(8.0)
                .pt(4.0)
                .pb(6.0),
        );

    for mode in Mode::ALL {
        let selected = mode == active;
        let row_icon = match mode {
            Mode::Ask => &ic::LOCK,
            Mode::Auto => &ic::CIRCLE_CHECK,
            Mode::Full => &ic::WARNING,
        };
        let row_color = if mode == Mode::Full && selected {
            Color::srgb(0x3B82F6)
        } else if selected {
            p.text
        } else {
            p.icon_muted
        };
        let option = row()
            .key(match mode {
                Mode::Ask => "perm-opt-ask",
                Mode::Auto => "perm-opt-auto",
                Mode::Full => "perm-opt-full",
            })
            .w_full()
            .px(8.0)
            .py(7.0)
            .gap(10.0)
            .radius(7.0)
            .center_y()
            .fill(if selected { p.hover } else { Color::TRANSPARENT })
            .hover(p.hover)
            .role("button")
            .label_static(mode.label())
            .focusable(true)
            .child(icon(row_icon, 15.0).color(row_color).shrink_by(0.0))
            .child(
                col()
                    .grow(1.0)
                    .shrink()
                    .gap(1.0)
                    .child(text(mode.label()).font(TITLE_STYLE).color(if selected { p.text } else { p.text }))
                    .child(text(mode.description()).font(DESC_STYLE).color(p.muted)),
            )
            .children(selected.then(|| icon(&ic::CHECK_SMALL, 15.0).color(row_color).shrink_by(0.0)))
            .on_press(move |s: &mut App, tx: &mut Tx| {
                set_mode(s, mode, tx);
            });
        menu = menu.child(option);
    }

    el().key("perm-mode-anchor")
        .child(trigger)
        .child(menu)
}
