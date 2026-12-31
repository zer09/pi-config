import { CustomEditor, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { styleThinking } from "./colors";

export default function thinkingBorder(pi: ExtensionAPI): void {
	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui" || ctx.ui.getEditorComponent()) return;

		class ThinkingEditor extends CustomEditor {
			override render(width: number): string[] {
				if (this.getText().trimStart().startsWith("!")) return super.render(width);

				const level = pi.getThinkingLevel();
				// Scope the color to this draw so Pi keeps control of Bash mode.
				const original = this.borderColor;
				this.borderColor = (text) => styleThinking(level, ctx.ui.theme, text);
				try {
					return super.render(width);
				} finally {
					this.borderColor = original;
				}
			}
		}

		ctx.ui.setEditorComponent((tui, theme, keybindings) =>
			new ThinkingEditor(tui, theme, keybindings, { embedWorkingStatus: true }),
		);
	});
}
