import { status, hint } from '../ui.js';
import * as store from '../store.js';
import { t } from '../i18n.js';
import { input, select, interactive } from '../prompt.js';
import { chooseModel, validateModel } from '../models.js';
import { normalizeProfileName, validateProfileName } from '../profile-name.js';
import { applyAnyRouterProfile, isAnyRouterUrl } from '../anyrouter.js';
import { displayUrl, claudeEndpoint, withClaudeModel, OPENAI_DEFAULT_BASE_URL } from '../providers.js';
import { selectProfile, inputApiKey } from './shared.js';

async function renameTarget(name) {
  const next = normalizeProfileName(await input(t('common.profile_name'), name));
  if (next === name) return name;
  const valid = validateProfileName(next);
  if (valid !== true) throw new Error(valid);
  if (store.occupied(next)) throw new Error(t('edit.exists', { name: next }));
  return next;
}

export function editChoices() {
  return ['model', 'key', 'url', 'rename'].map((value) => ({ name: t('edit.' + value), value }));
}

function changeClaudeCredentials(profile, url, apiKey) {
  const updated = { ...profile, apiUrl: url, apiKey };
  if (updated.env) {
    const { ANTHROPIC_AUTH_TOKEN, ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL, ...rest } = updated.env;
    updated.env = rest;
  }
  if (url !== claudeEndpoint(profile)) delete updated.auth;
  if (isAnyRouterUrl(url) || isAnyRouterUrl(profile.apiUrl)) return applyAnyRouterProfile(updated);
  return updated;
}

async function editModel(entry, supplied) {
  // The direct Codex path only needs config.toml. Leave auth.json unopened.
  if (entry.type === 'codex' && supplied) {
    store.setCodexModel(entry.name, supplied);
    return true;
  }
  const { name, profile, preset, current, apiKey, url } = store.inspectProfile(entry);
  const model = supplied ?? await chooseModel(preset, { current, apiKey, url });
  if (model === current) return false;
  if (entry.type === 'codex') store.setCodexModel(name, model);
  else {
    const updated = withClaudeModel(profile, model);
    store.saveClaudeProfile(name, isAnyRouterUrl(url) ? applyAnyRouterProfile(updated) : updated);
  }
  return true;
}

async function editCredentials(entry, field) {
  const { name, type, profile, url, apiKey, current } = store.inspectProfile(entry);
  const codex = type === 'codex';
  // Keep the historical prompt order for scripts. Changing the endpoint
  // requires a fresh key so the previous one cannot go to another service.
  const legacy = field === 'legacy';
  const editUrl = field === 'url' || (legacy && type !== 'deepseek');
  const fallback = url || (codex ? OPENAI_DEFAULT_BASE_URL : '');
  const nextUrl = editUrl ? await input(t('ui.endpoint'), fallback, displayUrl(fallback)) : url;
  const changedUrl = nextUrl !== url;
  const nextKey = field === 'key' || legacy || changedUrl
    ? await inputApiKey(`API Key · ${displayUrl(nextUrl)}`, changedUrl ? '' : apiKey)
    : apiKey;
  const nextName = legacy ? await renameTarget(name) : name;
  if (changedUrl || nextKey !== apiKey) {
    if (codex && changedUrl) store.updateCodexProfile(name, nextKey, nextUrl, current);
    else if (codex) store.setCodexApiKey(name, nextKey);
    else store.saveClaudeProfile(name, changeClaudeCredentials(profile, nextUrl, nextKey));
    if (isAnyRouterUrl(nextUrl)) hint(t('new.anyrouter_1m'));
  }
  return nextName;
}

export async function editCommand(args, { field } = {}) {
  if (args.length > 3 || (args.length > 1 && args[1] !== '--model')) throw new Error(t('edit.usage'));
  if (args[1] === '--model') field = 'model';
  const supplied = args.length === 3 ? validateModel(args[2]) : undefined;
  if (field === 'model' && supplied === undefined && !interactive()) throw new Error(t('edit.usage'));

  const entry = await selectProfile(args, 'pick.edit');
  const { name, type } = entry;
  field ??= interactive()
    ? await select(name, editChoices(), 0, { back: true, compact: true, hint: t('ui.choose'), typeAll: true })
    : 'legacy';

  let nextName = name;
  if (field === 'model') {
    if (!await editModel(entry, supplied)) return { name };
  } else if (field === 'rename') {
    nextName = await renameTarget(name);
    if (nextName === name) return { name };
  } else nextName = await editCredentials(entry, field);

  if (nextName !== name) {
    if (type === 'codex') store.renameCodexProfile(name, nextName);
    else store.renameClaudeProfile(name, nextName);
  }
  status('success', t(nextName === name ? 'edit.updated' : 'edit.renamed', { name: nextName }));
  return { name: nextName };
}
