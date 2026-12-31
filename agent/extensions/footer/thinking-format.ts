/**
 * Thinking-level display helpers for footer.
 *
 * The footer renders colored Unicode shapes whose color and glyph follow Pi's
 * active thinking level. These glyphs intentionally do not require Nerd Font.
 */

import type { Theme } from "@earendil-works/pi-coding-agent";

const glyphs = {
	off: "○",
	minimal: "·",
	low: "◦",
	medium: "◇",
	high: "◆",
	xhigh: "●",
	max: "✦",
};

/**
 * Format the thinking-level indicator glyph.
 *
 * @param level - Active thinking level from Pi.
 * @param theme - Active Pi theme.
 * @param glyphCount - Number of times to repeat the active glyph.
 * @returns The themed thinking shape segment.
 */
export function formatThinkingDot(level: string, theme: Theme, glyphCount = 1): string {
	if (!Object.hasOwn(glyphs, level)) return theme.fg("thinkingText", "●".repeat(glyphCount));
	const key = level as keyof typeof glyphs;
	return theme.getThinkingBorderColor(key)(glyphs[key].repeat(glyphCount));
}
