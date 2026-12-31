# Provider reference

`ccc new --list` prints the preset IDs and model choices for your version.
These defaults live in [src/providers.js](../src/providers.js). Check that your
key matches the service, plan and region before choosing a preset.

## Claude Code

| Preset | Base URL | First choice | Reference |
| --- | --- | --- | --- |
| `deepseek` | `https://api.deepseek.com/anthropic` | `deepseek-flash` | [DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/claude_code/) |
| `glm` | `https://open.bigmodel.cn/api/anthropic` | `glm-5.3-flash` | [Zhipu](https://docs.bigmodel.cn/cn/coding-plan/tool/claude) |
| `kimi` | `https://api.moonshot.cn/anthropic` | `kimi-k3.2-flash` | [Kimi API](https://platform.kimi.com/docs/api/messages) |
| `kimi-code` | `https://api.kimi.com/coding/` | `k3.2-flash` | [Kimi Code](https://www.kimi.com/code/docs/third-party-tools/claude-code.html) |
| `minimax` | `https://api.minimax.cn/anthropic` | `MiniMax-M4` | [MiniMax](https://platform.minimax.cn/docs/m-plan/claude-code) |
| `qwen` | `https://dashscope.aliyuncs.com/apps/anthropic` | `qwen3.7-max` | [Model Studio](https://help.aliyun.com/zh/model-studio/claude-code) |
| `qwen-coding` | `https://coding.dashscope.aliyuncs.com/apps/anthropic` | `qwen3.7-plus` | [Coding Plan](https://help.aliyun.com/zh/model-studio/base-url) |
| `qwen-token` | `https://token-plan.cn-beijing.maas.aliyuncs.com/apps/anthropic` | `auto` | [Token Plan](https://help.aliyun.com/zh/model-studio/base-url) |
| `ollama` | `http://localhost:11434` | Local list | [Ollama](https://docs.ollama.com/integrations/claude-code) |
| `lmstudio` | `http://localhost:1234` | Local list | [LM Studio](https://lmstudio.ai/docs/developer/anthropic-compat) |
| `claude` | `https://api.anthropic.com` or custom | Client default | |

The picker saves the selected model ID. For a new provider profile, Claude Code
uses this ID for its model aliases and subagents too. Explicit profile overrides
take priority. To switch an existing profile, run `ccc edit ds --model deepseek-flash`.
Use a manual ID for optional client suffixes such as `[1m]` when supported.

## Codex

| Preset | Base URL | First choice | Reference |
| --- | --- | --- | --- |
| `deepseek-codex` | `https://api.deepseek.com` | `deepseek-flash` | [DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/agent_integrations/codex/) |
| `ollama-codex` | `http://localhost:11434/v1` | Local list | [Ollama](https://docs.ollama.com/integrations/codex) |
| `lmstudio-codex` | `http://localhost:1234/v1` | Local list | [LM Studio](https://lmstudio.ai/docs/developer/openai-compat/responses) |
| `codex` | `https://api.openai.com/v1` or custom | Client default | |

Custom Codex servers must implement the Responses API. CCC sets the endpoint,
key and model in an isolated profile. For advanced capabilities such as image
input, consult the provider's model catalog instructions. Model changes preserve
custom provider settings and session files.

## Local models

Selecting a local preset checks [Ollama's installed tags](https://docs.ollama.com/api/tags)
or [LM Studio's model list](https://lmstudio.ai/docs/developer/openai-compat/models)
without sending a cloud key. If the server is offline, the menu still offers
examples and manual entry. For scripts, pass `--model` with the exact ID
installed on your machine. Use a custom endpoint for nonstandard ports or
authenticated servers.
