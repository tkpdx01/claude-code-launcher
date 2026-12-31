import readline from 'node:readline';
import { cyan, dim, bold } from '../color.js';
import { t } from '../i18n.js';
import { clip, graphemes } from '../ui.js';
import { backspace, Cancelled, interactive } from './common.js';

let nonTtyLinesPromise;
let nonTtyLineIndex = 0;

function loadNonTtyLines() {
  if (!nonTtyLinesPromise) {
    nonTtyLinesPromise = new Promise((resolve, reject) => {
      const chunks = [];
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (chunk) => chunks.push(chunk));
      process.stdin.on('end', () => {
        const text = chunks.join('').replace(/\r\n/g, '\n');
        resolve(text.split('\n'));
      });
      process.stdin.on('error', reject);
    });
  }
  return nonTtyLinesPromise;
}

async function readNonTtyAnswer(defaultValue = '') {
  const lines = await loadNonTtyLines();
  if (nonTtyLineIndex >= lines.length) return defaultValue;
  const answer = lines[nonTtyLineIndex++];
  return answer.trim() || defaultValue;
}

// Show a prompt and read one trimmed line; piped stdin consumes answers in order.
function ask(prompt, defaultValue = '') {
  if (!process.stdin.isTTY) {
    process.stdout.write(prompt);
    return readNonTtyAnswer(defaultValue).then((answer) => {
      process.stdout.write('\n');
      return answer;
    });
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const escape = (_, key) => { if (key?.name === 'escape') rl.close(); };
    process.stdin.on('keypress', escape);
    rl.once('SIGINT', () => rl.close());
    rl.once('close', () => {
      process.stdin.removeListener('keypress', escape);
      reject(new Cancelled());
    });
    rl.question(prompt, (answer) => {
      resolve(answer.trim() || defaultValue);
      rl.close();
    });
  });
}

// --- Text input ---
export function input(message, defaultValue = '', visibleDefault = defaultValue) {
  const suffix = visibleDefault ? ` ${dim(`(${visibleDefault})`)}` : '';
  return ask(`  ${cyan('◆')} ${bold(message)}${suffix} `, defaultValue);
}

export function secretInput(message, current = '') {
  const prompt = `  ${cyan('◆')} ${bold(message)}${current ? ' ' + dim(t('common.keep_secret')) : ''} `;
  if (!process.stdin.isTTY) return ask(prompt, current);
  return new Promise((resolve, reject) => {
    let value = '';
    let done = false;
    let pasting = false;
    let queued = false;
    const terminal = interactive();
    const out = process.stdout;
    // The mask is derived only from new input. Keeping an existing key
    // reveals neither its length nor any of its characters.
    function paint(first = false) {
      queued = false;
      if (done || !terminal) return;
      const room = Math.max(1, (out.columns || 80) - 1);
      const count = /^[ -~]*$/.test(value) ? value.length : Array.from(graphemes(value)).length;
      const stars = '*'.repeat(Math.min(count, Math.max(1, room - 4)));
      const label = count ? '  ' + cyan('◆') + ' API Key ' : prompt;
      out.write((first ? '\x1b[?2004h' : '\r\x1b[2K') + clip(label, room - stars.length) + stars);
    }
    function schedule() {
      if (queued || done || !terminal) return;
      queued = true;
      queueMicrotask(() => { if (queued) paint(); });
    }
    const wasRaw = !!process.stdin.isRaw;
    const cleanup = () => {
      if (done) return;
      done = true;
      out.removeListener('resize', schedule);
      if (terminal) out.write('\x1b[?2004l');
      process.stdin.setRawMode(wasRaw);
      process.stdin.removeListener('keypress', onKey);
      process.stdin.removeListener('end', onEnd);
      process.stdin.pause();
      process.removeListener('exit', cleanup);
      process.removeListener('SIGTERM', terminate);
      process.removeListener('SIGHUP', hangup);
    };
    const abort = (code) => { cleanup(); process.stdout.write('\n'); process.exit(code); };
    const terminate = () => abort(143);
    const hangup = () => abort(129);
    const onEnd = () => { cleanup(); reject(new Error(t('common.cancelled'))); };
    const onKey = (str, key = {}) => {
      if (done) return;
      if (key.name === 'paste-start') { pasting = true; return; }
      if (key.name === 'paste-end') { pasting = false; schedule(); return; }
      if (pasting && (!str || key.ctrl || key.meta || /[\x00-\x1f\x7f-\x9f]/u.test(str))) return;
      if (key.name === 'escape') {
        cleanup();
        process.stdout.write('\n');
        return reject(new Cancelled());
      }
      if (key.ctrl && ['c', 'd'].includes(key.name)) return abort(130);
      if (['return', 'enter'].includes(key.name)) {
        if (queued) paint();
        cleanup();
        process.stdout.write('\n');
        return resolve(value.trim() || current);
      } else if (key.name === 'backspace') value = backspace(value);
      else if (key.ctrl && key.name === 'u') value = '';
      else if (str && !key.ctrl && !key.meta && !/[\x00-\x1f\x7f-\x9f]/u.test(str)) value += str;
      if (!pasting) schedule();
    };
    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    process.stdin.once('end', onEnd);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.once('exit', cleanup);
    process.once('SIGTERM', terminate);
    process.once('SIGHUP', hangup);
    // A paste can arrive the instant the prompt becomes visible. Disable echo first.
    if (terminal) {
      out.on('resize', schedule);
      paint(true);
    } else out.write(prompt);
  });
}

// --- Confirm (y/n) ---
export async function confirm(message, defaultValue = false) {
  const hint = defaultValue ? 'Y/n' : 'y/N';
  const answer = (await ask(`  ${cyan('◆')} ${bold(message)} ${dim(`(${hint})`)} `)).toLowerCase();
  if (answer === '') return defaultValue;
  return answer === 'y' || answer === 'yes';
}
