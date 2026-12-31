// Codex launch logic — CODEX_HOME + process env, no global pollution

import * as store from './store.js';
import { buildCodexEnv } from './env.js';
import { yellow } from './color.js';
import { t } from './i18n.js';

const CODEX_UNSANDBOXED_FLAG = '--dangerously-bypass-approvals-and-sandbox';

// `-d` must pass -c policy overrides because profile sandbox_mode is stripped.
// Do not also pass --ask-for-approval: Codex clap rejects it with the YOLO flag.
export function buildCodexLaunchArgs(dangerouslySkipPermissions = false, extraArgs = []) {
  const args = [];
  if (dangerouslySkipPermissions) {
    args.push(
      '-c', 'sandbox_mode="danger-full-access"',
      '-c', 'approval_policy="never"',
      CODEX_UNSANDBOXED_FLAG,
      '--sandbox', 'danger-full-access',
    );
  }
  args.push(...extraArgs);
  return args;
}

export function prepareCodex(profileName, dangerouslySkipPermissions = false, extraArgs = []) {
  store.materializeJsonCodexProfile(profileName);
  const codexHome = store.getCodexProfileDir(profileName);
  const apiKey = store.getCodexLaunchKey(profileName);
  if (store.repairCodexProfileConfig(profileName).renamedProvider) {
    console.error(yellow(t('launch.fix_provider')));
  }
  return {
    command: 'codex', label: 'launch.codex',
    env: buildCodexEnv(codexHome, apiKey),
    args: buildCodexLaunchArgs(dangerouslySkipPermissions, extraArgs),
  };
}
