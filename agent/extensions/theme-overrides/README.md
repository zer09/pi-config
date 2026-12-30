# theme-overrides

Pi starts through its standard executable. This extension registers a manual `/theme-sync` command and performs no startup probe or background polling. A manual sync updates the running TUI without writing settings. It respects an explicit `--use-theme` choice.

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

## Troubleshooting

- **Theme does not change:** run `/theme-sync`; system changes no longer trigger automatic runtime updates. Make sure the active and saved themes are managed, and no explicit `--use-theme` was supplied.
- **Linux does not switch:** ensure a DBus session and `xdg-desktop-portal` are available.
- **WSL does not switch:** ensure `reg.exe` is available at `/mnt/c/Windows/System32/reg.exe` or on PATH.
- **Theme changes without `/theme-sync`:** check for another auto-theme extension or Pi's terminal-following theme selection.
