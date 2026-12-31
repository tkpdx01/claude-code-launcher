<p align="center">
  <img src="https://raw.githubusercontent.com/tkpdx01/claude-code-launcher/v3.0.0/docs/images/ccc-icon.png" width="96" alt="CCC icon">
</p>
<h1 align="center">ccc</h1>
<p align="center">Pick a profile, switch models, and launch Claude Code or Codex.</p>
<p align="center"><a href="https://www.npmjs.com/package/@tkpdx01/ccc">npm</a> · Node.js 18+ · macOS / Linux / Windows · Zero runtime dependencies</p>

![CCC profile picker with ds selected and DeepSeek Flash active](https://raw.githubusercontent.com/tkpdx01/claude-code-launcher/v3.0.0/docs/images/cli-preview.svg)

## Start

Install Claude Code or Codex and make sure its command is on your PATH.

```bash
npm install -g @tkpdx01/ccc
ccc new ds --preset deepseek     # paste your key and press Enter for Flash
ccc ds                           # launch Claude Code with this profile
ccc                              # open the picker
```

Already have a `ds` profile? Use `ccc edit ds --model deepseek-flash` to
switch its model while keeping your key and endpoint. Upgrading leaves your
existing choices intact.

## Presets

Run `ccc new` and type a service or model name. Accept the suggested profile
name or enter your own. `ccc new --list` prints every preset and model ID.

| Service | Claude Code | Codex |
| --- | --- | --- |
| DeepSeek | `deepseek` | `deepseek-codex` |
| Zhipu GLM | `glm` | |
| Kimi | `kimi`, `kimi-code` | |
| MiniMax | `minimax` | |
| Qwen | `qwen`, `qwen-coding`, `qwen-token` | |
| Ollama | `ollama` | `ollama-codex` |
| LM Studio | `lmstudio` | `lmstudio-codex` |
| Standard or custom endpoint | `claude` | `codex` |

Choose the preset that matches your API account or plan. Cloud presets work
offline during setup. You can enter a model ID manually. A custom Codex
endpoint offers an optional model lookup.

```bash
ccc new work --preset kimi-code
ccc new local --preset ollama --model qwen3-coder
ccc new dsx --preset deepseek-codex
```

For local models, start Ollama or LM Studio first. The picker checks the local
server, lists available models first and marks examples. CCC never downloads
models. See the [endpoint reference](https://github.com/tkpdx01/claude-code-launcher/blob/v3.0.0/docs/providers.md).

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
| `ccc edit [profile]` | Change one field at a time |
| `ccc show [profile]` | Inspect with secrets masked |
| `ccc default [profile]` | Read or set the default. `--clear` resets it |
| `ccc apply [profile]` | Update global credentials with a recovery snapshot |
| `ccc delete [profile]` | Archive a profile, including its sessions |
| `ccc cleanup --keep c cc grok` | Preview a batch cleanup |
| `ccc restore [id]` | List recovery records or restore one |

```bash
ccc cc -p "Explain this project" --output-format json
ccc c -- exec "Explain this project"
ccc cc -- --help           # forward flags that ccc also understands
ccc 2                     # launch by list position (exact names take priority)
ccc c -d                  # bypass Codex approvals and sandbox
```

For Claude, `-d` passes `--dangerously-skip-permissions`. Launcher notices go to
stderr, leaving stdout available for the child CLI's JSON or streamed output.

## Clean up, then restore

```bash
ccc cleanup --keep c cc grok              # preview only
ccc cleanup --keep c cc grok --apply      # review and confirm
ccc restore                              # browse recovery records
ccc restore <id> --dry-run                # preview the affected paths
ccc restore <id>                          # restore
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

## Small by design

The npm package ships one minified JavaScript entry plus this README and package
metadata. It has **no runtime dependencies**. Screenshots, icons, tests, source
modules, and build tools stay in the repository.

```bash
npm ci
npm test                  # behavior and regression tests
npm run test:package      # build, pack, install, and verify the actual tarball
node scripts/preview.mjs  # refresh the demo from the real picker
```

The only development dependency is a pinned esbuild, used for release bundling.
CI checks Node.js 18, 20, 22, and 24 on Linux, macOS, and Windows. Commit
`package-lock.json` alongside dependency changes.

## 中文速用

- 新建 DeepSeek 配置用 `ccc new ds --preset deepseek`，粘贴密钥时显示星号，回车选择 Flash。
- 已有配置用 `ccc edit ds --model deepseek-flash`，再运行 `ccc ds` 启动。
- 运行 `ccc`，输入服务商、模型或配置名筛选。回车启动，`→` 换模型，`Tab` 查看操作，`Ctrl+L` 切换语言。
- `ccc new --list` 查看全部预设。使用本地开源模型时，先启动 Ollama 或 LM Studio。

## License

MIT
