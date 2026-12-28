-- Copy the lines you want into ~/.config/hypr/bindings.lua.
-- Change the chords if your keymap already uses them.
o.bind("SUPER + ALT + O", "Open Murmur", "murmur")
o.bind("SUPER + ALT + ESCAPE", "Stop Murmur", "murmur --stop")

hl.window_rule({
    name = "murmur-bar",
    match = { title = "^Murmur$" },
    float = true,
    pin = true,
    move = { "monitor_w * 0.5 - window_w * 0.5", 40 },
})
hl.window_rule({
    name = "murmur-annotations",
    match = { title = "^Murmur Overlay$" },
    float = true,
    no_focus = true,
    no_initial_focus = true,
    move = { 0, 0 },
    size = { "monitor_w", "monitor_h" },
})
