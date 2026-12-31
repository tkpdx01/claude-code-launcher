import { prepareClaude } from './claude.js';
import { prepareCodex } from './codex.js';
import { spawnCli, superviseCli } from './spawn.js';
import { red } from './color.js';
import { t } from './i18n.js';
import { status } from './ui.js';

// Both clients share one child lifecycle. Never echo prompts, credentials,
// command-line arguments, or the path of private temporary settings.
export function launchProfile({ type, name, json }, dangerous = false, args = []) {
  const plan = type === 'codex'
    ? prepareCodex(name, dangerous, args)
    : prepareClaude(name, dangerous, args, json);
  try {
    status('launch', t(plan.label, { name }), dangerous ? t('launch.full_access') : '');
    const child = spawnCli(plan.command, plan.args, { stdio: 'inherit', env: plan.env });
    superviseCli(child, {
      cleanup: plan.cleanup,
      onError: (error) => console.error(red(error.code === 'ENOENT'
        ? t('launch.missing', { client: plan.command })
        : t('launch.failed', { msg: error.message }))),
    });
  } catch (error) {
    plan.cleanup?.();
    throw error;
  }
}
