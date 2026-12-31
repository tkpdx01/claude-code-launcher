import fs from 'node:fs';
import { atomicWrite, exists } from '../files.js';
import { claudePath, readProfileJson, ensureDirs, getDefaultProfileName, setDefaultProfile } from './storage.js';

export function claudeProfileExists(name) {
  return readClaudeProfile(name) != null;
}

// Parse profile from raw JSON — handles both old (full settings.json) and new (slim) formats.
// Returns normalized shape: { type, apiUrl, apiKey, env?, settings?, model? }
// Does NOT write to disk — callers decide whether to persist.
export function parseClaudeProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.type === 'codex') return null;
  if (raw.type === 'claude' || raw.type === 'deepseek') return raw;
  if (raw.type) return null;
  // Old format: full settings.json copy with env.ANTHROPIC_AUTH_TOKEN
  if (raw.env?.ANTHROPIC_AUTH_TOKEN || raw.env?.ANTHROPIC_API_KEY) {
    const { env = {}, ...restSettings } = raw;
    const { ANTHROPIC_AUTH_TOKEN, ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL, ...restEnv } = env;
    const result = {
      type: 'claude',
      apiUrl: ANTHROPIC_BASE_URL || '',
      apiKey: ANTHROPIC_AUTH_TOKEN || ANTHROPIC_API_KEY || '',
    };
    if (!ANTHROPIC_AUTH_TOKEN && ANTHROPIC_API_KEY) result.auth = 'ANTHROPIC_API_KEY';
    // Preserve extra env vars from old profile
    const filteredEnv = Object.fromEntries(
      Object.entries(restEnv).filter(([k]) => !k.startsWith('CLAUDE_CODE_') && !k.startsWith('DISABLE_')),
    );
    if (Object.keys(filteredEnv).length > 0) result.env = filteredEnv;
    if (Object.keys(restSettings).length > 0) result.settings = restSettings;
    return result;
  }
  // Unknown but has apiKey (partially migrated?)
  if (raw.apiKey !== undefined) return { ...raw, type: 'claude' };
  return null;
}

export function parseJsonCodexProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.type === 'codex') return raw;
  return null;
}

export function readJsonCodexProfile(name) {
  return parseJsonCodexProfile(readProfileJson(name));
}

export function readClaudeProfile(name) {
  return parseClaudeProfile(readProfileJson(name));
}

export function saveClaudeProfile(name, profile) {
  ensureDirs();
  const data = { type: 'claude', ...profile };
  atomicWrite(claudePath(name), JSON.stringify(data, null, 2) + '\n');
}

export function renameClaudeProfile(name, newName) {
  const source = claudePath(name);
  const target = claudePath(newName);
  if (exists(target)) throw new Error('Profile already exists');
  fs.renameSync(source, target);
  try {
    if (getDefaultProfileName() === name) setDefaultProfile(newName);
  } catch (error) {
    fs.renameSync(target, source);
    throw error;
  }
}

export function deleteClaudeProfile(name) {
  fs.rmSync(claudePath(name), { force: true });
}
