# ccc 中文指南

[使用手册](commands.md) · [模型与接口](providers.md) · [版本记录](../CHANGELOG.md)

安装 Node.js 18 或更高版本，以及 Claude Code 或 Codex。先在终端确认 `claude` 或 `codex` 能运行。

```sh
npm install -g @tkpdx01/ccc
ccc
```

第一次运行会直接进入服务列表。输入 `deepseek`、`kimi`、`qwen` 或中文名筛选。按 `Ctrl+L` 切换中文，设置会自动保存。

## 两步启用 DeepSeek Flash

```sh
ccc new ds --preset deepseek
ccc ds
```

第一条命令创建配置。粘贴 API 密钥，确认星号已出现，回车选择默认模型 `deepseek-flash`。第二条命令用这套配置启动 Claude Code。如果新建时已经选择立即启动，可以省略第二条。

已有 `ds` 配置时，运行下方命令只切换模型，保留当前密钥和接口地址。

```sh
ccc edit ds --model deepseek-flash
```

需要用 Codex 时，运行 `ccc new dsx --preset deepseek-codex`，然后用 `ccc dsx` 启动。

## 选择服务

| 服务 | Claude Code 预设 | Codex 预设 |
| --- | --- | --- |
| DeepSeek | `deepseek` | `deepseek-codex` |
| 智谱 GLM | `glm` | — |
| Kimi 开放平台 / Kimi Code | `kimi` / `kimi-code` | — |
| MiniMax | `minimax` | — |
| 通义千问 API / Coding Plan / Token Plan | `qwen` / `qwen-coding` / `qwen-token` | — |
| Ollama | `ollama` | `ollama-codex` |
| LM Studio | `lmstudio` | `lmstudio-codex` |
| 官方或自定义接口 | `claude` | `codex` |

选项要和你的密钥、套餐及地域匹配。`ccc new --list` 列出所有预设和可选模型，也可以手动输入模型 ID。

本地模型请先在 Ollama 或 LM Studio 中安装，并启动本地服务。选择本地预设后，ccc 优先显示服务返回的模型。标为「示例」的条目仅供参考，ccc 不会帮你下载模型。

```sh
ccc new local --preset ollama --model qwen3-coder
ccc local
```

## 常用操作

| 按键 | 操作 |
| --- | --- |
| ↑ ↓ / 回车 | 移动 / 启动 |
| → / Tab | 切换模型 / 查看全部操作 |
| 输入关键词 / Esc | 筛选 / 清除筛选或返回 |
| Ctrl+N / Ctrl+E | 新建 / 编辑 |
| Ctrl+S / Ctrl+F | 查看详情 / 设为默认 |
| Ctrl+L / Ctrl+R | 切换语言 / 查看归档 |
| Ctrl+A / Ctrl+D | 应用到全局 / 归档 |

在密钥输入框里，输入或粘贴只显示星号。退格删除一个字符，`Ctrl+U` 清空，`Esc` 取消。编辑时留空回车会保留旧密钥。更换接口后，需要重新输入密钥。

## 隔离与恢复

日常启动不会改写全局设置。Claude Code 使用私有临时设置，Codex 使用各自的 `CODEX_HOME`。`ccc default ds` 只改变选择器的默认选中项。`ccc apply ds` 经确认后才会写入全局，并创建恢复记录。

```sh
ccc list
ccc show ds
ccc cleanup --keep ds local
ccc restore
```

清理命令默认只预览。确认要归档的项目后，追加 `--apply`。`ccc restore` 可查看历史记录，`ccc restore <id> --dry-run` 预览将要恢复的文件。配置、会话和恢复记录里可能包含密钥，请妥善保管 `~/.ccc/`。
