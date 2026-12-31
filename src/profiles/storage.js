import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_DIR, PROFILES_DIR, CODEX_PROFILES_DIR } from '../config.js';
import { isSafeProfileName } from '../profile-name.js';
import { atomicWrite, privateDir } from '../files.js';

// ---- Directory setup ----

export function ensureDirs() {
  for (const dir of [CONFIG_DIR, PROFILES_DIR, CODEX_PROFILES_DIR]) {
    privateDir(dir);
  }
}

// ---- Shared file helpers ----

const MISSING_FILE = new Set(['ENOENT', 'ENOTDIR', 'EISDIR']);

// Returns null for a missing file; callers treat that like "no profile".
export function readText(file) {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch (err) {
    if (MISSING_FILE.has(err.code)) return null;
    throw err;
  }
}

// Unreadable or malformed JSON is skipped like a missing profile.
export function readJsonObject(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function claudePath(name) {
  return path.join(PROFILES_DIR, `${name}.json`);
}

export function readProfileJson(name) {
  return readJsonObject(claudePath(name));
}

export function codexDir(name) {
  return path.join(CODEX_PROFILES_DIR, name);
}

export function codexAuthPath(name) {
  return path.join(codexDir(name), 'auth.json');
}

export function codexConfigPath(name) {
  return path.join(codexDir(name), 'config.toml');
}

export function codexDirExists(name) {
  return fs.existsSync(codexAuthPath(name));
}

export function getDefaultProfileName() {
  const name = readText(path.join(CONFIG_DIR, 'default'))?.trim();
  return isSafeProfileName(name) ? name : '';
}

export function setDefaultProfile(name) {
  if (name && !isSafeProfileName(name)) throw new Error('Invalid default profile name');
  ensureDirs();
  atomicWrite(path.join(CONFIG_DIR, 'default'), name ? name + '\n' : '');
}
