import { getProfileSummaries, getDefaultProfileName } from './store.js';
import { launchProfile } from './launch.js';
import { select, Cancelled } from './prompt.js';
import { t, getLang, setLang } from './i18n.js';
import { profileChoices, status } from './ui.js';
import { editChoices } from './commands/edit.js';

const bindings = {
  n: 'new', e: 'edit', a: 'apply', d: 'delete', s: 'show', f: 'default', l: 'lang', r: 'restore',
};
const globalActions = new Set(['new', 'lang', 'restore']);
const request = (action) => (profile) => profile || globalActions.has(action) ? { action, profile } : undefined;
const shortcuts = Object.fromEntries(Object.entries(bindings).map(([key, action]) => [key, request(action)]));
const keys = { right: request('model'), tab: request('more') };

async function actions(profile) {
  const options = ['default', 'show', 'new', 'lang', 'restore', 'apply', 'delete'].map((action) => {
    const key = Object.keys(bindings).find((key) => bindings[key] === action);
    return { name: t('menu.' + action), value: action, description: '^' + key.toUpperCase(), searchText: action };
  });
  return select(profile.name, [...editChoices(), ...options], 0, {
    back: true, compact: true, typeAll: true, hint: t('ui.choose'),
  });
}

export async function mainMenu(commands, version, dangerous) {
  let focus;
  for (;;) {
    const rows = getProfileSummaries();
    try {
      if (!rows.length) {
        const created = await commands.new([], { fromMenu: true });
        if (!created) return;
        focus = created.name;
        continue;
      }
      const favorite = getDefaultProfileName();
      const choices = profileChoices(rows, favorite);
      let index = rows.findIndex((p) => p.name === focus);
      if (index < 0) index = rows.findIndex((p) => p.name === favorite);
      const selected = await select(`CCC  v${version}`, choices, Math.max(0, index), {
        shortcuts, keys, typeAll: true, compact: true, hint: t('ui.profile_keys'), shortHint: t('ui.profile_short'),
      });
      if (!selected) return;
      if (!selected.action) return launchProfile(selected, dangerous);
      const { profile } = selected;
      focus = profile?.name;
      const action = selected.action === 'more' ? await actions(profile) : selected.action;
      if (action === 'lang') { setLang(getLang() === 'en' ? 'zh' : 'en'); continue; }
      const field = ['model', 'key', 'url', 'rename'].includes(action) ? action : undefined;
      const command = commands[field ? 'edit' : action];
      const result = await command(globalActions.has(action) ? [] : [profile.name], { field, fromMenu: true });
      if (result?.name) focus = result.name;
    } catch (error) {
      if (!rows.length) {
        if (error instanceof Cancelled) return;
        throw error;
      }
      if (!(error instanceof Cancelled)) status('error', error.message);
    }
  }
}
