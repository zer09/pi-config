import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Match the package's own instructions, not arbitrary page text about recipes or setup.
const heading = "\n## Browser Control\n\n";
const disconnected = "The browser_* tools are available in this session; the browser is just not connected yet. Call browser_setup first to connect (the user can also run /browser-setup), then use the browser_* tools. ";
const retryRule = "- After browser_setup succeeds, retry the browser tool that failed.\n";
const offerRule = "- After finishing a multi-step browser task the user is likely to repeat (an export, a report, a routine check), offer once to save it as a recipe: propose a name and which typed or selected values are params. Do not offer again for the same task.\n";
const saveHint = "\n\nThis browser task is now several replayable steps long. When the whole task is done, end your final message with one offer to save it as a recipe with browser_save_recipe (a proposed name and params). Offer once; do not repeat it.";

const guidance =
  'For each authorized browser task, first call `browser_list_tabs({ scope: "owned" })` once and wait for the result. Continue immediately on success, even with zero tabs. ' +
  "Only on `not_connected`, a missing daemon socket or daemon startup failure, ask the user to run `/browser-setup` and wait for confirmation. Never call `browser_setup` yourself. " +
  "Do not offer to save recipes. Save them only on request.\n\n";

export default function (pi: ExtensionAPI) {
  // Load after Browser Harness: it has already rendered the tool rules into the prompt.
  pi.on("before_agent_start", ({ systemPrompt }) => {
    const start = systemPrompt.lastIndexOf(heading);
    if (start < 0) return;
    const browser = systemPrompt.slice(start + heading.length);
    if (!browser.startsWith(disconnected) && !browser.startsWith("You control the user's running Chrome through `browser_*` tools")) return;
    const base = systemPrompt.slice(0, start).replace(retryRule, "").replace(offerRule, "");
    return { systemPrompt: base + heading + guidance + browser.replace(disconnected, "") };
  });

  pi.on("tool_result", ({ toolName, isError, content, structuredContent }) => {
    if (isError || !toolName.startsWith("browser_")) return;
    const first = content[0];
    if (first?.type !== "text" || !first.text.endsWith(saveHint)) return;
    const text = first.text.slice(0, -saveHint.length);
    const cleaned = [{ ...first, text }, ...content.slice(1)];
    return structuredContent === undefined ? { content: cleaned } : { content: cleaned, structuredContent };
  });
}
