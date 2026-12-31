import fs from 'node:fs';
import { CODEX_PROFILES_DIR, PROFILES_DIR } from '../config.js';
import { exists } from '../files.js';
import { t } from '../i18n.js';
import { isSafeProfileName } from '../profile-name.js';
import { OPENAI_DEFAULT_BASE_URL, claudeEndpoint, claudeModel, displayUrl, providerFor } from '../providers.js';
import { canonicalCodexName, readCodexMetadata, inspectCodex } from './codex.js';
import { readProfileJson, claudePath, codexDir, codexDirExists } from './storage.js';
import { readJsonCodexProfile, parseClaudeProfile, parseJsonCodexProfile, readClaudeProfile } from './json.js';

// Do not pay for ICU collation on direct launches, help or version checks.
let collator;
function byName(a, b) {
  collator ??= new Intl.Collator('zh-CN', { sensitivity: 'base' });
  return collator.compare(a.name, b.name);
}

function entries(dir, options) {
  try { return fs.readdirSync(dir, options); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

function jsonEntry(name) {
  const raw = readProfileJson(name);
  const json = parseJsonCodexProfile(raw) || parseClaudeProfile(raw);
  return json ? { name, type: json.type, json } : null;
}

// Scanning is read-only. A full Codex directory takes precedence over its
// slim precursor. Never parse credentials a second time to build a menu.
function scanProfiles() {
  const profiles = new Map();
  for (const file of entries(PROFILES_DIR)) {
    if (!file.endsWith('.json')) continue;
    const name = file.slice(0, -5);
    const entry = jsonEntry(name);
    if (entry) profiles.set(name, entry);
  }
  for (const item of entries(CODEX_PROFILES_DIR, { withFileTypes: true })) {
    if (!item.isDirectory() || !codexDirExists(item.name)) continue;
    const current = profiles.get(item.name);
    if (!current || current.type === 'codex') profiles.set(item.name, { name: item.name, type: 'codex' });
  }
  return [...profiles.values()].sort(byName);
}

const reference = ({ name, type }) => ({ name, type });

export function getAllProfiles() {
  return scanProfiles().map(reference);
}

// Menu rows are safe to pass to the renderer. Never expose the backing JSON.
export function getProfileSummaries() {
  return scanProfiles().map(({ name, type, json }) => {
    let url = '', model = '', invalid = false;
    if (type !== 'codex') {
      url = json.env?.ANTHROPIC_BASE_URL || json.apiUrl || json.settings?.env?.ANTHROPIC_BASE_URL || '';
      model = claudeModel(json);
    } else if (json) {
      url = json.apiUrl || OPENAI_DEFAULT_BASE_URL;
      model = json.model || '';
    } else {
      try { ({ baseUrl: url, model } = readCodexMetadata(name)); }
      catch { invalid = true; }
    }
    const provider = providerFor(type, type === 'codex' ? url : claudeEndpoint(json));
    return { name, type, url: displayUrl(url), model, provider: provider.id, invalid };
  });
}

function exact(name) {
  const entry = jsonEntry(name);
  if (entry && entry.type !== 'codex') return entry;
  if (codexDirExists(name)) return { name: canonicalCodexName(name), type: 'codex' };
  return entry;
}

export function resolveEntry(input) {
  if (isSafeProfileName(input)) {
    const entry = exact(input);
    if (entry) return entry;
    if (!/^\d+$/.test(input)) return null;
    const index = Number(input);
    if (!Number.isSafeInteger(index) || index < 1) return null;
    return scanProfiles()[index - 1] || null;
  }
  // Preserve manually created Unicode names without joining untrusted paths.
  if (typeof input !== 'string' || !input || /[\\/\0]/.test(input)) return null;
  return scanProfiles().find((p) => p.name === input) || null;
}

// Only commands that actually need credentials request a fully loaded profile.
export function inspectProfile({ name, type, json }) {
  const codex = type === 'codex';
  const profile = codex ? inspectCodex(name, json) : json || readClaudeProfile(name);
  if (!profile) throw new Error(t('common.unreadable', { name }));
  const url = codex ? profile.baseUrl : claudeEndpoint(profile);
  return {
    name, type, profile, url, apiKey: profile.apiKey, preset: providerFor(type, url),
    current: codex ? profile.model : claudeModel(profile),
  };
}

export function occupied(name) {
  return isSafeProfileName(name) && (exists(claudePath(name)) || exists(codexDir(name)));
}

export function resolveProfile(input) {
  const entry = resolveEntry(input);
  return entry && reference(entry);
}

export function anyProfileExists(name) {
  const entry = isSafeProfileName(name) && exact(name);
  return entry ? { exists: true, type: entry.type } : { exists: false, type: null };
}

export function profilePaths(profiles) {
  const targets = new Set();
  for (const { name, type } of profiles) {
    if (!isSafeProfileName(name)) throw new Error('Invalid profile name');
    if (type === 'codex') {
      if (exists(codexDir(name))) targets.add(codexDir(name));
      if (readJsonCodexProfile(name)) targets.add(claudePath(name));
    } else targets.add(claudePath(name));
  }
  // Include rename links, without following them when moving/deleting.
  const actualTargets = new Set([...targets].map((file) => fs.realpathSync(file)));
  for (const entry of entries(CODEX_PROFILES_DIR, { withFileTypes: true })) {
    if (!entry.isSymbolicLink()) continue;
    const link = codexDir(entry.name);
    try { if (actualTargets.has(fs.realpathSync(link))) targets.add(link); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return [...targets];
}
