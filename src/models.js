// Presets are available offline. Only a selected local server or an explicit
// request for a remote catalog can trigger discovery.
import { input, select, interactive } from './prompt.js';
import { t } from './i18n.js';
import { gray, yellow } from './color.js';
import { OPENAI_DEFAULT_BASE_URL } from './providers.js';

const manual = Symbol('manual');
const discover = Symbol('discover');
const control = /[\x00-\x1f\x7f-\x9f]/u;

export function validateModel(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().startsWith('--') || control.test(value)) throw new Error(t('models.invalid'));
  return value.trim();
}

export function modelsUrl(baseUrl) {
  const url = new URL(baseUrl || OPENAI_DEFAULT_BASE_URL);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error(t('models.url'));
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith('/models') ? path : (path || '/v1') + '/models';
  return url.toString();
}

export async function fetchModels(url, key = '', timeout = 3500) {
  const headers = { Accept: 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  // A server error may echo credentials. Never print response bodies.
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
  const ids = rows.map((row) => row?.id ?? row?.name ?? row?.model)
    .filter((id) => typeof id === 'string' && !control.test(id))
    .map((id) => id.trim()).filter(Boolean);
  return [...new Set(ids)].sort();
}

export function modelChoices(preset, current, available = []) {
  const choices = [];
  if (preset.custom) choices.push({ name: t('models.default'), value: '' });
  const detected = new Set(available);
  const ids = new Set([...available, ...(preset.models || [])]);
  if (current) ids.add(current);
  for (const id of ids) {
    const note = id === current ? 'models.current'
      : detected.has(id) ? 'models.installed'
      : preset.local ? 'models.example'
      : id === preset.models?.[0] ? 'models.recommended' : '';
    choices.push({ name: id, description: note ? t(note) : '', value: id });
  }
  choices.push({ name: t('models.manual'), value: manual });
  return choices;
}

export async function chooseModel(preset, { current = '', apiKey = '', url = preset.url } = {}) {
  if (!interactive()) return current || preset.models?.[0] || '';
  let available = [];
  if (preset.local) {
    // Never attach a cloud API key to local discovery.
    const endpoint = new URL(preset.local === 'ollama' ? '/api/tags' : '/v1/models', preset.url);
    try { available = await fetchModels(endpoint, '', 850); } catch { /* offline examples remain available */ }
    if (!available.length) console.log(gray(t('models.local_missing', { service: preset.label })));
  }
  const choices = modelChoices(preset, current, available);
  if (preset.custom && preset.codex && apiKey) choices.push({ name: t('models.discover'), value: discover });
  const index = Math.max(0, choices.findIndex((option) => option.value === current));
  const options = { back: true, typeAll: true, compact: true, hint: t('ui.choose') };
  let value = await select(t('models.select'), choices, index, options);
  if (value === discover) {
    console.log(gray(t('models.fetching')));
    try {
      available = await fetchModels(modelsUrl(url), apiKey);
    } catch { /* fall back to manual entry */ }
    if (!available.length) {
      console.log(yellow(t('models.unavailable')));
      value = manual;
    } else {
      const fetched = modelChoices(preset, current, available);
      value = await select(t('models.select'), fetched, Math.max(0, fetched.findIndex((o) => o.value === current)), options);
    }
  }
  if (value !== manual) return value;
  return validateModel(await input(t('models.id'), current || preset.models?.[0] || ''));
}
