import { tomlString, fixCodexAnalyticsScope } from '../codex-config.js';
import { OPENAI_DEFAULT_BASE_URL } from '../providers.js';
import { setTomlValue, tomlText, scanToml } from '../toml.js';

const CCC_OPENAI_COMPAT_PROVIDER = 'ccc_openai';

function normalizeBaseUrl(baseUrl) {
  return (baseUrl || '').trim().replace(/\/+$/, '');
}

function isCustomOpenAIBaseUrl(baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl);
  return normalized && normalized !== normalizeBaseUrl(OPENAI_DEFAULT_BASE_URL);
}

export function generateCodexConfigToml(baseUrl, model) {
  const lines = ['# Codex profile managed by ccc'];
  const normalized = normalizeBaseUrl(baseUrl) || OPENAI_DEFAULT_BASE_URL;
  if (model) lines.push(`model = ${tomlString(model)}`);
  if (isCustomOpenAIBaseUrl(normalized)) {
    lines.push(`model_provider = "${CCC_OPENAI_COMPAT_PROVIDER}"`);
  }
  lines.push('', '[analytics]', 'enabled = false');
  if (isCustomOpenAIBaseUrl(normalized)) {
    lines.push('');
    lines.push(`[model_providers.${CCC_OPENAI_COMPAT_PROVIDER}]`);
    lines.push('name = "OpenAI Compatible"');
    lines.push(`base_url = ${tomlString(normalized)}`);
    lines.push('env_key = "OPENAI_API_KEY"');
    lines.push('wire_api = "responses"');
  }
  lines.push('');
  return lines.join('\n');
}

const updateRootKey = (text, key, value) => setTomlValue(text, [key], value);

function updateCodexProviderConfig(configToml, baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl) || OPENAI_DEFAULT_BASE_URL;
  if (!isCustomOpenAIBaseUrl(normalized)) return configToml;
  for (const [key, value] of Object.entries({
    name: '"OpenAI Compatible"', base_url: tomlString(normalized),
    env_key: '"OPENAI_API_KEY"', wire_api: '"responses"', requires_openai_auth: null,
  })) configToml = setTomlValue(configToml, ['model_providers', CCC_OPENAI_COMPAT_PROVIDER, key], value);
  return configToml;
}

export function codexMetadata(text) {
  const doc = scanToml(fixCodexAnalyticsScope(text));
  const provider = tomlText(doc, ['model_provider']) || 'openai';
  const baseUrl = tomlText(doc, ['model_providers', provider, 'base_url'])
    || (provider === 'openai' ? OPENAI_DEFAULT_BASE_URL : '');
  return { baseUrl, model: tomlText(doc, ['model']) };
}

export function getCodexBaseUrl(config) {
  return codexMetadata(config).baseUrl;
}

export function updateCodexConfigToml(configToml, baseUrl, model) {
  let next = fixCodexAnalyticsScope(sanitizeCodexConfigToml(configToml || ''));
  if (!next.trim()) return generateCodexConfigToml(baseUrl, model);

  const normalized = normalizeBaseUrl(baseUrl) || OPENAI_DEFAULT_BASE_URL;
  next = updateRootKey(next, 'model', model ? tomlString(model) : null);
  next = updateRootKey(
    next,
    'model_provider',
    isCustomOpenAIBaseUrl(normalized) ? `"${CCC_OPENAI_COMPAT_PROVIDER}"` : null,
  );
  next = updateCodexProviderConfig(next, normalized);
  return sanitizeCodexConfigToml(next);
}

export function sanitizeCodexConfigToml(configToml = '') {
  const { lines, eol, entries, sections } = scanToml(configToml);
  const remove = new Set();
  for (const entry of entries.filter((e) => /^sandbox(?:_mode|_permissions)?$/.test(e.path.at(-1)))) {
    for (let i = entry.start; i < entry.end; i++) remove.add(i);
  }
  for (const section of sections.filter((s) => s.path.length === 1 && s.path[0] === 'windows')) {
    const content = lines.slice(section.start + 1, section.end)
      .some((line, i) => !remove.has(section.start + 1 + i) && line.trim() && !line.trim().startsWith('#'));
    if (!content) for (let i = section.start; i < section.end; i++) remove.add(i);
  }
  return lines.filter((_, i) => !remove.has(i)).join(eol);
}
