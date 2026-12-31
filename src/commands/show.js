import { panel, profileLabel, pad, section } from '../ui.js';
import * as store from '../store.js';
import { t } from '../i18n.js';
import { cyan, gray, yellow, white, bold } from '../color.js';
import { selectProfile } from './shared.js';
import { displayUrl } from '../providers.js';
import { scanToml } from '../toml.js';

const sensitive = /key|token|secret|password|authorization|headers|cookie/i;
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) return displayUrl(value);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sensitive.test(key) ? '********' : redact(item)]));
}

function redactToml(text) {
  const { lines, eol, entries } = scanToml(text);
  for (const entry of entries.reverse()) {
    if (entry.path.some((key) => sensitive.test(key))) lines.splice(entry.start, entry.end - entry.start, `${entry.prefix}= "********"`);
  }
  return lines.join(eol).replace(/https?:\/\/[^\s"'<>]+/ig, displayUrl);
}

function maskKey(key) {
  if (!key) return t('common.not_set');
  return '********';
}

export async function showCommand(args) {
  const profileInfo = await selectProfile(args, 'pick.show');

  const isCodex = profileInfo.type === 'codex';
  const { profile, url, current, preset } = store.inspectProfile(profileInfo);
  console.log('\n' + panel([profileLabel({ type: profileInfo.type, provider: preset.id })], { title: bold(profileInfo.name) }));
  console.log();

  const fields = [
    [t('ui.endpoint'), displayUrl(url) || t('common.not_set')],
    ['API Key', yellow(maskKey(profile.apiKey))],
    [t('ui.model'), current || t('common.default')],
  ];
  if (isCodex && profile.configToml !== undefined) fields.push(['CODEX_HOME', store.getCodexProfileDir(profileInfo.name)]);
  for (const [label, value] of fields) console.log(`  ${pad(gray(label), 15)} ${white(value)}`);

  if (isCodex && profile?.configToml) {
    section('config.toml');
    for (const line of redactToml(profile.configToml).split('\n')) console.log(`  ${gray(line)}`);
  }
  if (profile?.env && Object.keys(profile.env).length > 0) {
    section(t('show.extra_env'));
    for (const [key, value] of Object.entries(profile.env)) {
      const display = sensitive.test(key) ? maskKey(String(value)) : redact(value);
      console.log(`  ${cyan(key)}  ${gray(display)}`);
    }
  }
  if (profile?.settings && Object.keys(profile.settings).length > 0) {
    section(t('show.settings_overrides'));
    console.log(JSON.stringify(redact(profile.settings), null, 2).split('\n').map((line) => `  ${gray(line)}`).join('\n'));
  }
  console.log();
}
