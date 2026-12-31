import type { Theme } from "@earendil-works/pi-coding-agent";
import { parseColor } from "@earendil-works/pi-tui";

function pair(light: string, dark: string) {
	return { light: parseColor(light), dark: parseColor(dark) };
}

// The editor border and footer glyph share the colors from archive/themes/{light,dark}.json.
const colors = new Map([
	["off", pair("#9ca0b0", "#6c7086")],
	["minimal", pair("#8c8fa1", "#7f849c")],
	["low", pair("#1e66f5", "#89b4fa")],
	["medium", pair("#df8e1d", "#f9e2af")],
	["high", pair("#8839ef", "#cba6f7")],
	["xhigh", pair("#d20f39", "#f38ba8")],
	["max", pair("#b00020", "#ff5555")],
]);

export function styleThinking(level: string, theme: Theme, text: string): string {
	const color = colors.get(level);
	if (!color) return theme.fg("thinkingText", text);
	return theme.style(text, { fg: color[theme.appearance] });
}
