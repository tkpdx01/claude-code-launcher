import { typeLabel, status, hint, pad } from '../ui.js';
import * as store from '../store.js';
import { t, getLang, setLang } from '../i18n.js';
import { input, confirm, select, interactive } from '../prompt.js';
import { chooseModel, validateModel } from '../models.js';
import { normalizeProfileName, validateProfileName } from '../profile-name.js';
import { applyAnyRouterProfile, isAnyRouterUrl } from '../anyrouter.js';
import { getPreset, PRESETS, displayUrl } from '../providers.js';
import { launchProfile } from '../launch.js';
import { inputApiKey, cancel } from './shared.js';
import { archiveProfiles, restoreRecovery } from '../recovery.js';

function parseNew(args) {
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--model' || arg === '--preset') {
      const key = arg.slice(2);
      if (parsed[key] !== undefined || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error(t('new.usage'));
      parsed[key] = args[++i];
    } else if (arg.startsWith('--') || parsed.name !== undefined) throw new Error(t('new.usage'));
    else parsed.name = normalizeProfileName(arg);
  }
  if (parsed.model !== undefined) parsed.model = validateModel(parsed.model);
  return parsed;
}

const clientName = (preset) => preset.codex ? 'Codex' : 'Claude Code';

export function presetChoices() {
  return PRESETS.map((preset) => ({
    name: preset.label,
    description: preset.custom ? t('new.custom')
      : [clientName(preset), preset.local ? t('new.local') : preset.models[0]].join('  ·  '),
    searchText: [preset.id, preset.terms, ...(preset.models || [])].join(' '),
    value: preset,
  }));
}

async function pickPreset(id) {
  if (id) {
    const preset = getPreset(id);
    if (!preset) throw new Error(t('new.unknown', { id }));
    return preset;
  }
  for (;;) {
    const selected = await select(t('new.service'), presetChoices(), 0, {
      typeAll: true, compact: true, back: true,
      hint: `${t('ui.choose')}   ^L ${t('menu.lang')}`, shortHint: t('ui.choose_short'),
      shortcuts: { l: () => 'lang' },
    });
    if (selected !== 'lang') return selected;
    setLang(getLang() === 'en' ? 'zh' : 'en');
  }
}

function saveProfile(name, previous, preset, url, apiKey, model) {
  const type = preset.codex ? 'codex' : preset.id === 'deepseek' ? 'deepseek' : 'claude';
  // Archive the old storage before replacing it, even for slim Codex JSON
  // which otherwise occupies the exact file the new profile will use.
  const move = previous.exists && (previous.type === 'codex') !== !!preset.codex;
  const wasDefault = move && store.getDefaultProfileName() === name;
  const id = move && archiveProfiles(store.profilePaths([{ name, type: previous.type }]), [name]);
  try {
    if (preset.codex) {
      if (previous.type === 'codex') store.updateCodexProfile(name, apiKey, url, model);
      else store.createCodexProfile(name, apiKey, url, model);
    } else {
      const profile = { type, apiUrl: url, apiKey, ...(model && { model }) };
      store.saveClaudeProfile(name, isAnyRouterUrl(url) ? applyAnyRouterProfile(profile, { setDefaultModel: true }) : profile);
    }
  } catch (error) {
    if (id) restoreRecovery(id);
    throw error;
  }
  if (wasDefault) store.setDefaultProfile(name);
  if (id) hint(t('recovery.saved', { id }));
  return { name, type };
}

export async function newCommand(args, { fromMenu = false } = {}) {
  if (args.length === 1 && args[0] === '--list') {
    for (const p of PRESETS) {
      console.log(`  ${pad(p.id, 17)} ${pad(clientName(p), 12)} ${p.models?.join(', ') || t('new.custom')}`);
    }
    return;
  }
  const options = parseNew(args);
  const preset = await pickPreset(options.preset);
  const suggestion = preset.short || preset.id;
  let name = options.name;
  if (!name && options.preset && !interactive()) name = suggestion;
  if (!name) {
    const defaultName = store.occupied(suggestion) ? '' : suggestion;
    name = normalizeProfileName(await input(t('common.profile_name'), defaultName));
  }
  const valid = validateProfileName(name);
  if (valid !== true) throw new Error(valid);

  const previous = store.anyProfileExists(name);
  if (!previous.exists && store.occupied(name)) throw new Error(t('new.occupied', { name }));
  if (previous.type === 'codex' && store.canonicalCodexName(name) !== name) {
    throw new Error(t('new.alias', { name: store.canonicalCodexName(name) }));
  }
  if (previous.exists && !await confirm(t('new.exists', { name, type: typeLabel(previous.type) }))) return cancel();

  const url = preset.custom ? await input(t('ui.endpoint'), preset.url) : preset.url;
  const apiKey = preset.local || await inputApiKey(`API Key · ${displayUrl(url)}`);
  const model = options.model ?? (preset.custom && !preset.codex ? '' : await chooseModel(preset, { apiKey, url }));
  const saved = saveProfile(name, previous, preset, url, apiKey, model);
  status('success', t('new.created', { name, model: model || clientName(preset) }));
  if (isAnyRouterUrl(url)) hint(t('new.anyrouter_1m'));
  if (!fromMenu && interactive() && await confirm(t('new.launch', { client: clientName(preset) }))) {
    launchProfile(saved);
    return true;
  }
  return saved;
}
