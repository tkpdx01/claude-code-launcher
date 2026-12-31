import { resolveEntry } from './store.js';
import { launchProfile } from './launch.js';
import { interactive } from './prompt.js';
import { t } from './i18n.js';
import { yellow } from './color.js';
import { mainMenu } from './menu.js';
import { listCommand } from './commands/list.js';
import { newCommand } from './commands/new.js';
import { editCommand } from './commands/edit.js';
import { deleteCommand } from './commands/delete.js';
import { showCommand } from './commands/show.js';
import { helpCommand } from './commands/help.js';
import { applyCommand } from './commands/apply.js';
import { cleanupCommand, restoreCommand } from './commands/recovery.js';
import { defaultCommand } from './commands/default.js';

const commands = {
  list: listCommand, ls: listCommand, help: helpCommand, new: newCommand,
  edit: editCommand, delete: deleteCommand, rm: deleteCommand, show: showCommand,
  apply: applyCommand, cleanup: cleanupCommand, restore: restoreCommand, default: defaultCommand,
};

export async function run(command, args, { dangerous, version }) {
  // Redirected stdin belongs to a child only when a profile is explicitly named.
  if (!command) return interactive() ? mainMenu(commands, version(), dangerous) : listCommand();
  if (Object.hasOwn(commands, command)) return commands[command](args);
  const entry = resolveEntry(command);
  if (!entry) throw new Error(`${t('common.not_exist', { name: command })}\n${yellow(t('common.not_exist_hint'))}`);
  return launchProfile(entry, dangerous, args);
}
