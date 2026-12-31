// Each preset represents a supported client + service pairing. Endpoints are
// matched exactly (apart from a final slash), never by hostname substring.
export const ANTHROPIC_DEFAULT_BASE_URL = 'https://api.anthropic.com';
export const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1';
export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/anthropic';
export const DEEPSEEK_MODELS = ['deepseek-flash', 'deepseek-v4-pro'];

const ollama = {
  label: 'Ollama', local: 'ollama', models: ['qwen3.5', 'qwen3-coder', 'glm-4.7-flash', 'gpt-oss:20b'],
  terms: '本地 开源 local oss',
};
const studio = {
  label: 'LM Studio', local: 'lmstudio', models: ['openai/gpt-oss-20b'], terms: '本地 开源 local oss',
};
const deepseek = { label: 'DeepSeek', models: DEEPSEEK_MODELS, terms: '深度求索 ds' };

export const PRESETS = [
  { id: 'claude', label: 'Claude Code', url: ANTHROPIC_DEFAULT_BASE_URL, custom: true, terms: 'anthropic 自定义' },
  { id: 'codex', label: 'Codex', url: OPENAI_DEFAULT_BASE_URL, custom: true, codex: true, terms: 'openai 自定义' },
  { id: 'deepseek', ...deepseek, url: DEEPSEEK_BASE_URL, short: 'ds' },
  { id: 'glm', label: 'GLM', url: 'https://open.bigmodel.cn/api/anthropic',
    models: ['glm-5.3-flash', 'glm-5.4'], terms: '智谱 zhipu bigmodel' },
  { id: 'kimi', label: 'Kimi API', url: 'https://api.moonshot.cn/anthropic',
    models: ['kimi-k3.2-flash', 'kimi-k3.1-pro'], terms: '月之暗面 moonshot' },
  { id: 'kimi-code', label: 'Kimi Code', url: 'https://api.kimi.com/coding/',
    models: ['k3.2-flash', 'k3.1-pro'], auth: 'ANTHROPIC_API_KEY', terms: '月之暗面 moonshot' },
  { id: 'minimax', label: 'MiniMax', url: 'https://api.minimax.cn/anthropic',
    models: ['MiniMax-M4'], terms: '稀宇' },
  { id: 'qwen', label: 'Qwen · API', url: 'https://dashscope.aliyuncs.com/apps/anthropic',
    models: ['qwen3.7-max', 'qwen3.6-flash'], terms: '通义千问 阿里云 百炼 dashscope' },
  { id: 'qwen-coding', label: 'Qwen · Coding Plan', url: 'https://coding.dashscope.aliyuncs.com/apps/anthropic',
    models: ['qwen3.7-plus'], terms: '通义千问 阿里云 百炼 dashscope' },
  { id: 'qwen-token', label: 'Qwen · Token Plan', url: 'https://token-plan.cn-beijing.maas.aliyuncs.com/apps/anthropic',
    models: ['auto', 'qwen3.8-flash', 'qwen4-max'], terms: '通义千问 阿里云 百炼' },
  { id: 'ollama', ...ollama, url: 'http://localhost:11434' },
  { id: 'lmstudio', ...studio, url: 'http://localhost:1234' },
  { id: 'deepseek-codex', ...deepseek, codex: true, url: 'https://api.deepseek.com' },
  { id: 'ollama-codex', ...ollama, codex: true, url: 'http://localhost:11434/v1' },
  { id: 'lmstudio-codex', ...studio, codex: true, url: 'http://localhost:1234/v1' },
];

export function getPreset(id) {
  return PRESETS.find((p) => p.id === id);
}

const trimSlash = (url) => String(url || '').trim().replace(/\/+$/, '');
const endpoints = new Map(PRESETS.map((p) => [trimSlash(p.url), p]));

export function providerFor(type, url) {
  const found = endpoints.get(trimSlash(url));
  if (found && !!found.codex === (type === 'codex')) return found;
  if (type === 'deepseek') return getPreset('deepseek');
  return getPreset(type === 'codex' ? 'codex' : 'claude');
}

export function claudeEndpoint(profile) {
  return profile.env?.ANTHROPIC_BASE_URL || profile.apiUrl || profile.settings?.env?.ANTHROPIC_BASE_URL ||
    (profile.type === 'deepseek' ? DEEPSEEK_BASE_URL : '');
}

export function claudeModel(profile) {
  return profile.env?.ANTHROPIC_MODEL ?? profile.settings?.env?.ANTHROPIC_MODEL ??
    (profile.model || profile.settings?.model || '');
}

// Edit the active model without destroying unrelated per-role overrides or
// leaving an older override ahead of the new selection.
export function withClaudeModel(profile, model) {
  const updated = structuredClone(profile);
  const assign = (object, key) => {
    if (model) object[key] = model;
    else delete object[key];
  };
  assign(updated, 'model');
  if (updated.settings?.model !== undefined) assign(updated.settings, 'model');
  for (const env of [updated.settings?.env, updated.env]) {
    if (env?.ANTHROPIC_MODEL !== undefined) assign(env, 'ANTHROPIC_MODEL');
  }
  return updated;
}

// Endpoint previews must not echo credentials embedded in a user-supplied URL.
export function displayUrl(url) {
  return String(url || '').split(/[?#]/, 1)[0].replace(/^(https?:\/\/)[^/]*@/i, '$1');
}
