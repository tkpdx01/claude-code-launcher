import { applyAnyRouterEnv } from './anyrouter.js';
import { isModelOverrideKey } from './model-keys.js';
import { claudeEndpoint, providerFor } from './providers.js';

// The child and its private settings must agree, including model aliases.
export function getClaudeProfileEnv(profile) {
  const url = claudeEndpoint(profile);
  const provider = providerFor(profile.type, url);
  const auth = profile.auth === 'ANTHROPIC_API_KEY' ? profile.auth : provider.auth || 'ANTHROPIC_AUTH_TOKEN';
  const env = {
    ...profile.settings?.env,
    DISABLE_TELEMETRY: '1',
    DISABLE_ERROR_REPORTING: '1',
    DISABLE_AUTOUPDATER: '1',
    DISABLE_BUG_COMMAND: '1',
    ...(url && { ANTHROPIC_BASE_URL: url }),
    // Never send a second, inherited credential to a new endpoint.
    ...(profile.apiKey && { ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', [auth]: profile.apiKey }),
    ...profile.env,
  };
  if (profile.model) env.ANTHROPIC_MODEL ??= profile.model;
  if (!provider.custom && env.ANTHROPIC_MODEL && url.replace(/\/+$/, '') === provider.url.replace(/\/+$/, '')) {
    for (const role of ['FABLE', 'OPUS', 'SONNET', 'HAIKU']) {
      env[`ANTHROPIC_DEFAULT_${role}_MODEL`] ??= env.ANTHROPIC_MODEL;
    }
    env.CLAUDE_CODE_SUBAGENT_MODEL ??= env.ANTHROPIC_MODEL;
  }
  return applyAnyRouterEnv(url, env);
}

export function buildClaudeEnv(profile, profileEnv = getClaudeProfileEnv(profile)) {
  const env = { ...process.env, ...profileEnv };

  // Override model env vars with empty string (not delete!) so process env
  // takes priority over ~/.claude/settings.json user setting source.
  // Deleting would let Claude Code fall back to user settings which contain
  // model overrides specific to the main endpoint.
  for (const key of Object.keys(env)) {
    if (isModelOverrideKey(key) && !Object.prototype.hasOwnProperty.call(profileEnv, key)) {
      env[key] = '';
    }
  }

  return env;
}

// Build child process env for Codex launch.
export function buildCodexEnv(codexHome, apiKey) {
  const env = { ...process.env, CODEX_HOME: codexHome };
  // OPENAI_BASE_URL is deprecated; endpoint is in config.toml
  delete env.OPENAI_BASE_URL;
  if (apiKey) {
    env.OPENAI_API_KEY = apiKey;
  } else {
    delete env.OPENAI_API_KEY;
  }
  return env;
}
