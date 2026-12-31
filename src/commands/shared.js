// Helpers shared by the profile commands: argument resolution, prompts, and exits.
import * as store from '../store.js';
import { t } from '../i18n.js';
import { secretInput, select, interactive } from '../prompt.js';
import { profileChoices, status } from '../ui.js';
import { yellow } from '../color.js';

// Resolve the profile named by the first argument, or offer an interactive
// pick. Exits when there is nothing to choose from or the name is unknown.
export async function selectProfile(args, messageKey) {
  if (args[0]) {
    const entry = store.resolveEntry(args[0]);
    if (!entry) throw new Error(t('common.not_exist', { name: args[0] }));
    return entry;
  }
  const all = store.getProfileSummaries();
  if (!all.length) {
    console.log(yellow(t('common.no_profiles')));
    process.exit(0);
  }
  return select(t(messageKey), profileChoices(all), 0, {
    typeAll: true, compact: true, hint: t('ui.choose'),
  });
}

export async function inputApiKey(message, current = '') {
  for (;;) {
    const value = await secretInput(message, current);
    if (value) return value;
    if (!interactive()) throw new Error(t('common.apikey_required'));
    status('warning', t('common.apikey_required'));
  }
}

export function cancel() {
  console.log(yellow(t('common.cancelled')));
  return false;
}
