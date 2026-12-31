import { cyan, gray, dim, bold, selected } from '../color.js';
import { clip, pad, width, plain, columns, graphemes } from '../ui.js';
import { t } from '../i18n.js';

// Keep the newest input visible without splitting CJK or emoji characters.
function queryTail(value, limit) {
  if (limit <= 0) return '';
  if (width(value) <= limit) return value;
  const parts = Array.from(graphemes(value), ({ segment }) => segment);
  let result = '';
  let used = 1;
  for (let i = parts.length - 1; i >= 0; i--) {
    const size = width(parts[i]);
    if (used + size > limit) break;
    result = parts[i] + result;
    used += size;
  }
  return '…' + result;
}

export function layout(stdout, choices, cursor, searching, compact) {
  const size = Math.max(1, Math.min(columns() + 2, (stdout.columns || 80) - 1));
  // Leave a row for the cursor so the menu can always be erased in place.
  const height = Math.max(1, (stdout.rows || 24) - 1);
  const showDescriptions = size >= 58;
  const showDetail = !showDescriptions && !!choices[cursor]?.description && height >= 6;
  const showHeading = height >= 4 || (!searching && height === 2);
  const showSearch = (!compact || searching) && (height >= 3 || (searching && height === 2));
  const showHelp = height >= 3;
  const visible = Math.max(1, Math.min(compact ? 16 : 12, height - showHeading - showSearch - showHelp - showDetail));
  return { size, showDescriptions, showDetail, showHeading, showSearch, showHelp, visible };
}

export function render(layout, { choices, cursor, cursorPos, displayIndices, filteredIndices, total, searching, query, message, options, labelWidth }) {
  const { size, showDescriptions, showDetail, showHeading, showSearch, showHelp, visible } = layout;
  const displayCursor = displayIndices === filteredIndices ? cursorPos : Math.max(0, displayIndices.indexOf(cursor));
  const start = Math.max(0, Math.min(displayIndices.length - visible, displayCursor - Math.floor(visible / 2)));
  const end = Math.min(start + visible, displayIndices.length);
  const position = `${String(filteredIndices.length ? cursorPos + 1 : 0).padStart(2, '0')} / ${String(filteredIndices.length).padStart(2, '0')}`;
  const title = message || t('ui.actions');
  const titleSpace = size - width(position) - 6;
  const heading = titleSpace > 4
    ? `${pad(bold(title), titleSpace)} ${gray(position)}` : clip(bold(title), size - 5);
  const lines = showHeading ? [`  ${cyan('╭─')} ${heading}`] : [];

  if (showSearch) {
    const count = searching ? t('ui.matches', { count: filteredIndices.length, total }) : '';
    const showCount = count && size >= width(count) + 16;
    const inputWidth = Math.max(0, size - 6 - (showCount ? width(count) + 2 : 0));
    const text = searching ? queryTail(query, inputWidth - 1) + cyan('▏') : dim(t('ui.search_hint'));
    const content = showCount ? `${pad(text, inputWidth)}  ${dim(count)}` : clip(text, inputWidth);
    lines.push(`  ${gray('│')} ${cyan('/')} ${content}`);
  }

  for (const i of displayIndices.slice(start, end)) {
    const choice = choices[i];
    if (choice.separator) {
      lines.push(`  ${gray('│')} ${clip(dim(choice.name || ''), size - 4)}`);
      continue;
    }
    let label = choice.name;
    if (showDescriptions && choice.description) {
      label = pad(label, labelWidth) + (choice.detail ? choice.description : dim(choice.description));
    }
    if (i === cursor) {
      lines.push(`  ${cyan('│')}${selected(pad(' › ' + plain(label), size - 3))}`);
    } else {
      lines.push(`  ${gray('│')}   ${clip(label, size - 6)}`);
    }
  }

  if (!filteredIndices.length) lines.push(`  ${gray('│')}   ${dim(t('ui.no_matches'))}`);
  if (showDetail) lines.push(`  ${gray('│')}   ${clip(choices[cursor].detail || dim(choices[cursor].description), size - 6)}`);
  if (showHelp) {
    const helpKey = searching ? 'ui.search_keys' : 'ui.keys';
    const hint = size < 54 && options.shortHint ? options.shortHint : options.hint;
    const help = !searching && hint ? hint : t(size < 54 ? helpKey + '_short' : helpKey);
    lines.push(`  ${cyan('╰─')} ${clip(gray(help), size - 5)}`);
  }
  return lines.map((line) => clip(line, size));
}
