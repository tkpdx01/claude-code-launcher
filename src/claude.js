// Claude Code launch logic — runtime merge, temp file, zero global pollution

import fs from 'fs';
import os from 'os';
import path from 'path';
import { TMP_DIR } from './config.js';
import { readClaudeSettings, mergeClaudeSettings } from './claude-settings.js';
import { buildClaudeEnv, getClaudeProfileEnv } from './env.js';
import * as store from './store.js';
import { t } from './i18n.js';

// Detect ccline at runtime — only set if binary exists
function detectCcline() {
  const platform = os.platform();
  const cclinePath = platform === 'win32'
    ? path.join(os.homedir(), '.claude', 'ccline', 'ccline.exe')
    : path.join(os.homedir(), '.claude', 'ccline', 'ccline');

  // Use expandable path for the command (~ works in Claude Code's shell execution)
  const command = platform === 'win32'
    ? '%USERPROFILE%\\.claude\\ccline\\ccline.exe'
    : '~/.claude/ccline/ccline';

  if (fs.existsSync(cclinePath)) {
    return { type: 'command', command, padding: 0 };
  }
  return null;
}

// Write merged settings to a temp file under ~/.ccc/tmp/
function writeTempSettings(profileName, settings) {
  fs.mkdirSync(TMP_DIR, { recursive: true, mode: 0o700 });
  const dir = fs.mkdtempSync(path.join(TMP_DIR, 'claude-'));
  const tmpPath = path.join(dir, `${profileName}.json`);
  const cleanup = () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(settings, null, 2) + '\n', { mode: 0o600 });
    return { tmpPath, cleanup };
  } catch (err) {
    cleanup();
    throw err;
  }
}

export function prepareClaude(profileName, dangerouslySkipPermissions = false, extraArgs = [], profile = store.readClaudeProfile(profileName)) {
  if (!profile) throw new Error(t('common.not_exist', { name: profileName }));
  if (!profile.apiKey) throw new Error(`${t('common.apikey_required')}\n  → ccc edit ${profileName}`);

  const isDeepseek = profile.type === 'deepseek';

  // Read main config (read-only).
  const main = readClaudeSettings();

  // Merge profile overrides and credentials into a new settings object.
  const profileEnv = getClaudeProfileEnv(profile);
  const merged = mergeClaudeSettings(main, profile, { profileEnv });

  // Runtime ccline detection — only if user hasn't set statusLine.
  if (!merged.statusLine) {
    const ccline = detectCcline();
    if (ccline) merged.statusLine = ccline;
  }

  // Disable attribution.
  if (!merged.attribution || typeof merged.attribution !== 'object') {
    merged.attribution = { commit: '', pr: '' };
  }
  merged.includeCoAuthoredBy = false;

  if (dangerouslySkipPermissions) {
    if (!merged.permissions || typeof merged.permissions !== 'object' || Array.isArray(merged.permissions)) {
      merged.permissions = {};
    }
    merged.permissions.defaultMode = 'bypassPermissions';
  }

  const env = buildClaudeEnv(profile, profileEnv);
  const { tmpPath, cleanup } = writeTempSettings(profileName, merged);
  const args = ['--settings', tmpPath];
  if (dangerouslySkipPermissions) args.push('--dangerously-skip-permissions');
  args.push(...extraArgs);
  return { command: 'claude', args, env, cleanup, label: isDeepseek ? 'launch.deepseek' : 'launch.claude' };
}
