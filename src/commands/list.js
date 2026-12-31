import { getDefaultProfileName, getProfileSummaries } from '../store.js';
import { t } from '../i18n.js';
import { gray, yellow, bold } from '../color.js';
import { section, profileLabel, pad, clip, columns, width, hint } from '../ui.js';

export function listCommand() {
  const rows = getProfileSummaries();
  if (!rows.length) {
    console.log(yellow(t('common.no_profiles')));
    console.log(gray(t('common.no_profiles_hint')));
    return;
  }
  const tty = process.stdout.isTTY;
  const size = columns(112);
  const favorite = getDefaultProfileName();
  const num = Math.max(2, String(rows.length).length);
  const data = rows.map((p) => [
    p.name + (p.name === favorite ? ' ★' : ''), profileLabel(p),
    p.invalid ? t('ui.invalid') : p.model || '-', p.url || '-',
  ]);
  const columnsText = ['ui.profile', 'ui.type', 'ui.model', 'ui.endpoint'].map((key) => t(key));
  const widths = columnsText.slice(0, 3).map((title, i) => {
    const widest = data.reduce((n, row) => Math.max(n, width(row[i])), width(title));
    return tty ? Math.min([21, 18, 24][i], widest) : widest;
  });
  const prefix = num + widths[0] + widths[1] + 6;
  const compact = tty && size < prefix + 12;
  const showUrl = !tty || size >= prefix + widths[2] + 19;
  const format = (n, [name, provider, model, url]) => [
    n.padStart(num), pad(name, widths[0]), pad(provider, widths[1]),
    showUrl ? pad(model, widths[2]) : model, ...(showUrl ? [url] : []),
  ].join('  ');
  section(t('ui.profiles'), t('ui.count', { count: rows.length }));
  if (!compact) console.log('  ' + gray(format('#', columnsText)));
  data.forEach((row, i) => {
    const n = String(i + 1).padStart(num, '0');
    const [name, provider, model] = row;
    if (compact) {
      console.log('  ' + clip(`${gray(n)}  ${bold(name)}`, size));
      console.log('    ' + clip(gray(`${provider} · ${model}`), size - 2));
    } else {
      const line = format(n, row);
      console.log('  ' + (tty ? clip(line, size) : line));
    }
  });
  if (tty) hint(t('list.footer', { count: rows.length }));
}
