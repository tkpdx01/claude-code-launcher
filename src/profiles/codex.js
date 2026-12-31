import fs from 'node:fs';
import path from 'node:path';
import { CODEX_HOME_PATH, CODEX_PROFILES_DIR } from '../config.js';
import { OPENAI_DEFAULT_BASE_URL } from '../providers.js';
import { atomicWrite, atomicWriteBatch, privateDir, exists } from '../files.js';
import { isSafeProfileName } from '../profile-name.js';
import { fixCodexAnalyticsScope, fixReservedProviderName } from '../codex-config.js';
import { setTomlValue } from '../toml.js';
import { generateCodexConfigToml, sanitizeCodexConfigToml, updateCodexConfigToml, codexMetadata } from './codex-format.js';
import { readJsonCodexProfile } from './json.js';
import {
  ensureDirs, readText, readJsonObject, claudePath, codexDir, codexAuthPath,
  codexConfigPath, codexDirExists, getDefaultProfileName, setDefaultProfile,
} from './storage.js';

const GPT_55_MODEL = 'gpt-5.5';
const GPT_55_CATALOG_FILE = 'model-catalog.gpt-5.5.json';

export function codexProfileExists(name) {
  return codexDirExists(name) || readJsonCodexProfile(name) != null;
}

export function materializeJsonCodexProfile(name) {
  if (codexDirExists(name)) return false;
  const slim = readJsonCodexProfile(name);
  if (!slim?.apiKey) return false;
  createCodexProfile(name, slim.apiKey, slim.apiUrl || OPENAI_DEFAULT_BASE_URL, slim.model || '');
  return true;
}

export function readCodexProfile(name) {
  materializeJsonCodexProfile(name);
  return readDirectory(name);
}

function readDirectory(name) {
  const auth = readJsonObject(codexAuthPath(name));
  if (!auth) return null;
  const configToml = readText(codexConfigPath(name));
  return { auth, configToml: configToml === null ? '' : sanitizeCodexConfigToml(configToml) };
}

export function saveCodexProfile(name, auth, configToml) {
  ensureDirs();
  privateDir(codexDir(name));
  atomicWriteBatch([
    { file: codexConfigPath(name), data: sanitizeCodexConfigToml(configToml) },
    { file: codexAuthPath(name), data: JSON.stringify(auth, null, 2) + '\n' },
  ]);
  if (readJsonCodexProfile(name)) fs.unlinkSync(claudePath(name));
}

export function deleteCodexProfile(name) {
  fs.rmSync(codexDir(name), { recursive: true, force: true });
  if (readJsonCodexProfile(name)) fs.unlinkSync(claudePath(name));
}

export function codexCredentials(profile) {
  if (!profile) return { apiKey: '', baseUrl: '', model: '' };
  const { baseUrl, model } = codexMetadata(profile.configToml);
  return { apiKey: profile.auth?.OPENAI_API_KEY || '', baseUrl: baseUrl || OPENAI_DEFAULT_BASE_URL, model };
}

export function inspectCodex(name, json) {
  // Only launch, apply and directory operations require migration.
  if (codexDirExists(name)) {
    const profile = readDirectory(name);
    return profile && { ...codexCredentials(profile), configToml: profile.configToml };
  }
  const slim = json || readJsonCodexProfile(name);
  return slim && { apiKey: slim.apiKey || '', baseUrl: slim.apiUrl || OPENAI_DEFAULT_BASE_URL, model: slim.model || '' };
}

export function getCodexCredentials(name) {
  const { apiKey, baseUrl, model } = inspectCodex(name) || codexCredentials(null);
  return { apiKey, baseUrl, model };
}

export function getCodexLaunchKey(name) {
  const auth = readJsonObject(codexAuthPath(name));
  if (!auth) throw new Error('Cannot read Codex auth.json');
  return auth.OPENAI_API_KEY || '';
}

export function readCodexMetadata(name) {
  return codexMetadata(readText(codexConfigPath(name)) || '');
}

export function setCodexApiKey(name, apiKey) {
  if (!codexDirExists(name)) {
    const slim = readJsonCodexProfile(name);
    if (!slim) throw new Error('Missing Codex profile');
    atomicWrite(claudePath(name), JSON.stringify({ ...slim, apiKey }, null, 2) + '\n');
    return;
  }
  const auth = { auth_mode: 'apikey', OPENAI_API_KEY: apiKey };
  atomicWrite(codexAuthPath(name), JSON.stringify(auth, null, 2) + '\n');
}

// Changing a model must not rewrite auth.json, change the active provider,
// or replace custom provider tables with the generated compatible provider.
export function setCodexModel(name, model) {
  if (!codexDirExists(name)) {
    const slim = readJsonCodexProfile(name);
    if (!slim) throw new Error('Missing Codex profile');
    atomicWrite(claudePath(name), JSON.stringify({ ...slim, model }, null, 2) + '\n');
    return;
  }
  const file = codexConfigPath(name);
  const previous = readText(file) || '';
  let next = setTomlValue(fixCodexAnalyticsScope(previous), ['model'], model ? JSON.stringify(model) : null);
  next = ensureCodexModelCapabilities(name, next, model);
  if (next !== previous) atomicWrite(file, next);
}

function isGpt55Model(model) {
  return (model || '').trim().toLowerCase() === GPT_55_MODEL;
}

// Bring an on-disk Codex profile config up to date in a single read/write:
// drop obsolete sandbox keys, move misplaced [analytics] root keys, and
// rename the reserved "openai" provider. Returns what changed.
export function repairCodexProfileConfig(name) {
  const configPath = codexConfigPath(name);
  const original = readText(configPath);
  if (original === null) return { changed: false, renamedProvider: false };

  const upstream = fixCodexAnalyticsScope(sanitizeCodexConfigToml(original));
  const repaired = fixReservedProviderName(upstream);
  const changed = repaired !== original;
  if (changed) atomicWrite(configPath, repaired);
  return { changed, renamedProvider: repaired !== upstream };
}

function ensureGpt55CatalogFile(name) {
  const target = path.join(codexDir(name), GPT_55_CATALOG_FILE);
  if (fs.existsSync(target)) return true;

  const source = path.join(CODEX_HOME_PATH, GPT_55_CATALOG_FILE);
  if (!fs.existsSync(source)) return false;

  atomicWrite(target, fs.readFileSync(source));
  return true;
}

function ensureCodexModelCapabilities(name, configToml, model) {
  if (!isGpt55Model(model)) return configToml;

  let next = configToml;
  next = setTomlValue(next, ['model_reasoning_effort'], '"xhigh"');
  if (ensureGpt55CatalogFile(name)) {
    next = setTomlValue(next, ['model_catalog_json'], `'.\\${GPT_55_CATALOG_FILE}'`);
  }
  return next;
}

export function copyCodexProfileSupportFiles(name, targetDir) {
  const dir = codexDir(name);
  if (!fs.existsSync(dir) || !fs.existsSync(targetDir)) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && /^model-catalog.*\.json$/i.test(entry.name)) {
      atomicWrite(path.join(targetDir, entry.name), fs.readFileSync(path.join(dir, entry.name)));
    }
  }
}

export function createCodexProfile(name, apiKey, baseUrl, model) {
  const auth = { auth_mode: 'apikey', OPENAI_API_KEY: apiKey };
  const configToml = ensureCodexModelCapabilities(
    name,
    generateCodexConfigToml(baseUrl, model),
    model,
  );
  saveCodexProfile(name, auth, configToml);
}

export function updateCodexProfile(name, apiKey, baseUrl, model) {
  const existing = readCodexProfile(name);
  const auth = { auth_mode: 'apikey', OPENAI_API_KEY: apiKey };
  const baseConfig = existing?.configToml || '';
  const configToml = ensureCodexModelCapabilities(
    name,
    updateCodexConfigToml(baseConfig, baseUrl, model),
    model,
  );
  saveCodexProfile(name, auth, configToml);
}

// ---- Codex profile dir path (for CODEX_HOME) ----

export function getCodexProfileDir(name) {
  return codexDir(name);
}

// Old directory names remain as links so absolute session/database paths stay valid.
export function canonicalCodexName(name) {
  const dir = codexDir(name);
  if (!exists(dir) || !fs.lstatSync(dir).isSymbolicLink()) return name;
  const actual = fs.realpathSync(dir);
  if (path.dirname(actual) !== fs.realpathSync(CODEX_PROFILES_DIR)) {
    throw new Error('Codex profile link points outside the profile directory');
  }
  return path.basename(actual);
}

export function renameCodexProfile(name, newName) {
  if (!isSafeProfileName(newName) || exists(codexDir(newName)) || exists(claudePath(newName))) {
    throw new Error('Profile name is invalid or already exists');
  }
  materializeJsonCodexProfile(name);
  name = canonicalCodexName(name);
  const source = codexDir(name);
  const target = codexDir(newName);
  fs.renameSync(source, target);
  try {
    fs.symlinkSync(process.platform === 'win32' ? target : newName, source,
      process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    fs.renameSync(target, source);
    throw error;
  }
  if (getDefaultProfileName() === name) setDefaultProfile(newName);
}
