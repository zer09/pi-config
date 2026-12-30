# theme-overrides

**Disabled on native openSUSE.** Pi uses its built-in themes. The old entry point is excluded in [settings](../../settings.json) in case a previous installation still has it. The implementation lives in `manual.ts` outside automatic discovery. The custom palettes are [archived](../../../archive/themes/) outside the agent directory.

The notes below describe the retained code. No command, startup hook or appearance probe runs from this extension in the current configuration.

## Fixed behavior

Runtime constants live in `constants.ts`:

| Constant | Value | Description |
| --- | --- | --- |
| `QUERY_TIMEOUT_MS` | `1500` | Timeout in milliseconds for each manual one-shot appearance command. |

## Appearance detection

Only `/theme-sync` executes these one-shot local probes through Pi's extension API:

| Platform      | Probe                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| macOS         | `defaults read -g AppleInterfaceStyle`                                                                       |
| Linux         | `dbus-send` against `org.freedesktop.portal.Desktop` / `org.freedesktop.appearance color-scheme`             |
| Windows       | `reg.exe Query HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize /v AppsUseLightTheme` |
| WSL           | The same one-shot Windows `reg.exe` query through Windows interop                                            |
| OrbStack      | `mac defaults read -g AppleInterfaceStyle`                                                                   |

## Offline tests

Run `node --test agent/extensions/theme-overrides/index.test.ts` from the repository root. The test supplies a temporary agent directory and mocks the OS and Pi calls. It imports `manual.ts` directly and leaves the extension disabled.

## Before reactivation

The Linux probe maps both 0 and 2 to light. The desktop portal returned 0 (no preference) on this workstation. Preserve the existing theme when there is no preference and verify the probe against the desktop before restoring the command.
