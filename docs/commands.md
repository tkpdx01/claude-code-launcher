# Command reference

[Getting started](https://www.npmjs.com/package/@tkpdx01/ccc) · [Provider reference](providers.md) · [中文指南](zh-CN.md)

## Picker

| Key | Action |
| --- | --- |
| Enter | Launch the selected profile |
| → | Change its model |
| Tab | Show all actions |
| ↑ ↓ | Move |
| Type or / | Filter by name, provider or model |
| Esc | Clear the search, go back or exit |
| Ctrl+N / Ctrl+E | Create / edit a profile |
| Ctrl+S / Ctrl+F | Show details / set the ★ default |
| Ctrl+L / Ctrl+R | Switch English and Chinese / restore |
| Ctrl+A / Ctrl+D | Apply globally / archive |

The picker keeps your place after edits. Home, End, Page Up and Page Down
work in long lists. Narrow terminals show details for the selected row.
With redirected input or output, bare `ccc` prints the list.

## Commands

| Command | Purpose |
| --- | --- |
| `ccc list` | List profiles (`ls` also works) |
| `ccc new [name]` | Create a profile |
| `ccc new --list` | List the available presets and example models |
| `ccc new ds --preset deepseek` | Set up DeepSeek Flash for Claude Code |
| `ccc new local --preset ollama --model qwen3-coder` | Use an installed Ollama model |
| `ccc edit ds --model deepseek-flash` | Change only the model in an existing profile |
| `ccc edit [profile]` | Change one field at a time |
| `ccc show [profile]` | Inspect with secrets masked |
| `ccc default [profile]` | Read or set the default. `--clear` resets it |
| `ccc apply [profile]` | Update global credentials with a recovery snapshot |
| `ccc delete [profile]` | Archive a profile, including its sessions |
| `ccc cleanup --keep c cc` | Preview a batch cleanup |
| `ccc restore [id]` | List recovery records or restore one |

The following examples use a Claude Code profile called `cc` and a Codex profile called `c`.

```bash
ccc cc -p "Explain this project" --output-format json
ccc c -- exec "Explain this project"
ccc cc -- --help           # forward flags that ccc also understands
ccc 2                     # launch by list position (exact names take priority)
ccc c -d                  # bypass Codex approvals and sandbox
```

Use `-d` only in a trusted environment. For Claude, it passes
`--dangerously-skip-permissions`. Launcher notices go to stderr, leaving stdout
available for the child CLI's JSON or streamed output.

## Clean up, then restore

```bash
ccc cleanup --keep c cc                  # preview only
ccc cleanup --keep c cc --apply          # review and confirm
ccc restore                              # browse recovery records
ccc restore <id> --dry-run               # preview the affected paths
ccc restore <id>                         # restore
```

Automation can add `--yes` to cleanup with `--apply`, or to restore. Unknown
names in `--keep` stop cleanup. Restore refuses to overwrite an existing
profile or global settings edited since the snapshot.

Codex renaming preserves the complete directory, including sessions, databases,
skills, and instructions. Old names remain as compatibility links for absolute
session paths. Only the current name appears in the picker. Cleanup archives
those links together with the profile. Recovery records stay in
`~/.ccc/recovery/` until you remove them.

## How profiles work

```text
Claude profile + global settings → private temporary settings → claude
Codex profile directory         → dedicated CODEX_HOME        → codex
```

Normal launches leave global settings unchanged. Claude temporary files are
private and cleaned up on exit. Profile credentials are saved atomically with
owner-only permissions on POSIX systems.

Typing or pasting a key shows `*` characters. Backspace removes one character,
Ctrl+U clears the input, and Enter on an empty edit keeps your existing key.
Changing the endpoint requires entering a new key.

`apply` merges Claude settings. For Codex it updates the selected model/provider
and credentials while preserving MCP servers, project trust, and other global
preferences. Both create recovery snapshots. Codex credentials follow the active
provider, and editing preserves models missing from `/models`.

Legacy full Claude settings and slim Codex JSON profiles remain supported.
AnyRouter's 1M context overlay is applied automatically. Claude defaults
`skipWebFetchPreflight` to `true` and respects an explicit `false`.
