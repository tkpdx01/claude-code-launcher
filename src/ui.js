// Small terminal layout primitives. No fonts, themes, or packages to install.
import { bold, cyan, green, blue, magenta, gray, yellow, red, dim } from './color.js';
import { t } from './i18n.js';
import { getPreset } from './providers.js';

const sgr = /\x1b\[[0-9;]*m/g;
// Printable ASCII with no escape codes: one cell per character, no segmentation needed.
const simpleText = /^[\x20-\x7e]*$/;

// Intl.Segmenter takes several milliseconds to construct; most launcher output
// is plain ASCII and never needs it, so build it on first use.
let graphemeSegmenter;
export function graphemes(text) {
  graphemeSegmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return graphemeSegmenter.segment(text);
}

export function plain(value) {
  const text = String(value);
  return text.includes('\x1b') ? text.replace(sgr, '') : text;
}

function cellWidth(grapheme) {
  const code = grapheme.codePointAt(0);
  if (code < 32 || (code >= 0x7f && code < 0xa0) || /^\p{Mark}/u.test(grapheme)) return 0;
  if (/\p{Emoji_Presentation}|\uFE0F/u.test(grapheme)) return 2;
  return code >= 0x1100 && (
    code <= 0x115f || code === 0x2329 || code === 0x232a ||
    (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
    (code >= 0xac00 && code <= 0xd7a3) || (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe19) || (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) || (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x3fffd)
  ) ? 2 : 1;
}

// Yield [grapheme, cells] pairs; printable ASCII maps one character to one cell.
function* cells(text) {
  if (simpleText.test(text)) {
    for (const ch of text) yield [ch, 1];
    return;
  }
  for (const { segment } of graphemes(text)) yield [segment, cellWidth(segment)];
}

export function width(value) {
  const text = plain(value);
  if (simpleText.test(text)) return text.length;
  let total = 0;
  for (const [, size] of cells(text)) total += size;
  return total;
}

export function clip(value, limit) {
  const text = String(value);
  if (limit <= 0) return '';
  if (width(text) <= limit) return text;
  let result = '';
  let used = 0;
  for (const token of text.match(/\x1b\[[0-9;]*m|[^\x1b]+/g) || []) {
    if (token.startsWith('\x1b')) {
      result += token;
      continue;
    }
    for (const [segment, size] of cells(token)) {
      if (used + size > limit - 1) return result + '…' + (result.includes('\x1b') ? '\x1b[0m' : '');
      result += segment;
      used += size;
    }
  }
  return result;
}

export function pad(value, limit) {
  const text = clip(value, limit);
  return text + ' '.repeat(Math.max(0, limit - width(text)));
}

export function columns(max = 76) {
  return Math.max(8, Math.min(max, (process.stdout.columns || 80) - 4));
}

const TYPE_LABELS = { codex: 'Codex', deepseek: 'DeepSeek' };
const TYPE_COLORS = { codex: green, deepseek: blue };

export function typeLabel(type) {
  return TYPE_LABELS[type] || 'Claude';
}

export function typeTag(type) {
  const color = TYPE_COLORS[type] || magenta;
  return color(`● ${typeLabel(type)}`);
}

export function profileLabel(profile) {
  const preset = getPreset(profile.provider);
  if (!preset || preset.custom) return typeLabel(profile.type);
  return preset.label + (preset.codex ? ' / Codex' : '');
}

export function profileChoices(rows, favorite) {
  const labels = new Set(rows.map(profileLabel));
  const size = Math.max(...[...labels].map(width), 0) + 3;
  return rows.map((row, index) => profileChoice(row, index, row.name === favorite, size));
}

function profileChoice(profile, index, favorite, size) {
  const provider = getPreset(profile.provider);
  const color = provider?.local ? green : provider && !provider.custom ? blue : TYPE_COLORS[profile.type] || magenta;
  const model = profile.invalid ? t('ui.invalid') : profile.model;
  const prefix = gray(String(index + 1).padStart(2)) + '  ';
  const label = color(profileLabel(profile));
  return {
    name: prefix + bold(profile.name) + (favorite ? yellow(' ★') : ''),
    description: model ? pad(label, size) + gray(model) : label,
    detail: model ? label + ' · ' + model : label,
    searchText: [provider?.terms, provider?.id, profile.type, profile.model].filter(Boolean).join(' '),
    value: profile,
  };
}

export function panel(lines, { title = '', meta = '' } = {}) {
  const size = columns();
  const inner = size - 4;
  if (process.env.TERM === 'dumb' || !process.stdout.isTTY) {
    return ['  ' + [plain(title), plain(meta)].filter(Boolean).join('  '),
      ...lines.map((line) => '  ' + plain(line))].filter((line) => line.trim()).join('\n');
  }
  const titleWidth = Math.max(0, inner - width(meta) - 2);
  const heading = meta && titleWidth > 4
    ? pad(title, inner - width(meta)) + dim(meta)
    : clip(title, inner);
  return [
    `  ${gray('╭' + '─'.repeat(size - 2) + '╮')}`,
    ...(title ? [`  ${gray('│')} ${pad(heading, inner)} ${gray('│')}`] : []),
    ...lines.map((line) => `  ${gray('│')} ${pad(line, inner)} ${gray('│')}`),
    `  ${gray('╰' + '─'.repeat(size - 2) + '╯')}`,
  ].join('\n');
}

export function section(title, meta = '') {
  const size = columns();
  const label = `${bold(cyan(title))}${meta ? gray(`  ${meta}`) : ''}`;
  console.log(`\n  ${clip(label, size)}`);
  console.log(`  ${gray('─'.repeat(size))}`);
}

export function hint(message) {
  console.log(`\n  ${gray('↳')} ${dim(message)}\n`);
}

export function status(kind, message, detail = '') {
  const style = { success: [green, '✓'], error: [red, '×'], warning: [yellow, '!'], launch: [cyan, '↗'] }[kind];
  const [color, symbol] = style || [cyan, '·'];
  const write = kind === 'error' || kind === 'launch' ? console.error : console.log;
  write(`\n  ${color(symbol)} ${bold(message)}`);
  if (detail) write(`    ${gray(detail)}`);
  write();
}
