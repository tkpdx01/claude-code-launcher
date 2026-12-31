![ccc — switch models in Claude Code and Codex. The terminal picker shows DeepSeek Flash, Kimi and Ollama.](https://raw.githubusercontent.com/tkpdx01/claude-code-launcher/949caab32fdc8355a07c65150835c6111c438015/docs/images/ccc.svg)

<p align="center">
  <a href="https://github.com/tkpdx01/claude-code-launcher/blob/949caab32fdc8355a07c65150835c6111c438015/docs/zh-CN.md">中文指南</a> &nbsp; · &nbsp;
  <a href="https://github.com/tkpdx01/claude-code-launcher/blob/949caab32fdc8355a07c65150835c6111c438015/docs/providers.md">Providers</a> &nbsp; · &nbsp;
  <a href="https://github.com/tkpdx01/claude-code-launcher/blob/949caab32fdc8355a07c65150835c6111c438015/docs/commands.md">Commands</a>
</p>

```sh
npm install -g @tkpdx01/ccc
ccc
```

Choose a provider, name your profile and paste your key if prompted. Next time, type a name or model to switch profiles. Your global settings stay intact.

<kbd>Enter</kbd>&nbsp;Launch &nbsp; · &nbsp; <kbd>→</kbd>&nbsp;Model &nbsp; · &nbsp; <kbd>Tab</kbd>&nbsp;Actions

## Start with DeepSeek Flash

```sh
ccc new ds --preset deepseek
ccc ds
```

Already have `ds`? Run `ccc edit ds --model deepseek-flash` to keep your key and endpoint. For Codex, choose `deepseek-codex` when creating a profile.

## Pick a provider

| Setup | Available in `ccc new` |
| --- | --- |
| Cloud | DeepSeek, GLM, Kimi, MiniMax, Qwen |
| Local | Ollama, LM Studio |
| Custom | Anthropic Messages, OpenAI Responses |

Run `ccc new --list` to see all 15 presets and model IDs. Match the preset to your API or coding plan. Local presets show available models first.

```sh
ccc new work --preset kimi-code
ccc new local --preset ollama
```

## Set a default

```sh
ccc default ds
ccc
```

The picker opens on your ★ profile. Press <kbd>Ctrl+N</kbd> to add another, or <kbd>Ctrl+E</kbd> to edit a single field. Typed and pasted keys appear as asterisks. Leave the field empty to keep the saved key.

## 中文速用

运行 `ccc`，输入配置名、服务商或模型即可筛选。回车启动，`→` 换模型，`Tab` 查看操作，`Ctrl+L` 切换中英文。新建 DeepSeek 配置用 `ccc new ds --preset deepseek`，已有配置用 `ccc edit ds --model deepseek-flash`。

---

Requires **Node.js 18+** and `claude` or `codex` on your PATH. Runs on macOS, Linux and Windows with zero runtime dependencies.

[Releases](https://github.com/tkpdx01/claude-code-launcher/releases) · [Development](https://github.com/tkpdx01/claude-code-launcher/blob/949caab32fdc8355a07c65150835c6111c438015/docs/development.md) · MIT
