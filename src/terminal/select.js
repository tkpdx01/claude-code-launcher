import readline from 'node:readline';
import { green, bold } from '../color.js';
import { width, plain, clip } from '../ui.js';
import { backspace, Cancelled, interactive } from './common.js';
import { render, layout as menuLayout } from './render.js';

function searchText(value) {
  return plain(value).normalize('NFKC').toLowerCase();
}

// --- Searchable list selection ---
// Type to filter, or press / to search for text beginning with j, k, or q.
export function select(message, choices, defaultIndex = 0, options = {}) {
  return new Promise((resolve, reject) => {
    const allIndices = choices.map((_, i) => i);
    const selectableIndices = allIndices.filter((i) => !choices[i].separator);
    if (selectableIndices.length === 0) {
      resolve(undefined);
      return;
    }
    let cursorPos = Number.isInteger(defaultIndex)
      ? Math.max(0, Math.min(defaultIndex, selectableIndices.length - 1)) : 0;
    let filteredIndices = selectableIndices;
    const getCursor = () => filteredIndices[cursorPos];

    // Preserve piped-answer behavior without cursor controls in redirected output.
    if (!interactive()) {
      if (!Number.isInteger(defaultIndex) || defaultIndex < 0 || defaultIndex >= selectableIndices.length) cursorPos = 0;
      resolve(choices[getCursor()].value);
      return;
    }

    const stdout = process.stdout;
    let renderedLines = [];
    let lastColumns;
    let done = false;
    let drawScheduled = false;
    let searching = false;
    let query = '';
    const unfiltered = allIndices.length === selectableIndices.length ? selectableIndices : allIndices;
    let displayIndices = unfiltered;
    // Do no search work on an ordinary launch. Batch a pasted query into one
    // filter pass, flushing before navigation, actions or Enter use the result.
    let searchable;
    let pending = false;
    const labelWidth = Math.min(26, selectableIndices.reduce((max, i) => Math.max(max, width(choices[i].name)), 16)) + 2;

    function updateQuery(value) {
      query = value;
      pending = true;
      scheduleDraw();
    }

    function filter() {
      if (!pending) return;
      pending = false;
      const selected = getCursor();
      searchable ??= choices.map((choice) => searchText(
        [choice.name, choice.description, choice.searchText].filter(Boolean).join(' '),
      ));
      const words = searchText(query).trim().split(/\s+/u).filter(Boolean);
      filteredIndices = words.length
        ? selectableIndices.filter((i) => words.every((word) => searchable[i].includes(word)))
        : selectableIndices;
      // Hide group separators while filtering, and retain focus when it still matches.
      displayIndices = words.length ? filteredIndices : unfiltered;
      cursorPos = Math.max(0, filteredIndices.indexOf(selected));
    }

    const layout = () => menuLayout(stdout, choices, getCursor(), searching, options.compact);

    function erase() {
      // A terminal may reflow old rows after a resize; clear their physical
      // height at the new width, not just the previous logical row count.
      const terminalColumns = stdout.columns || 80;
      const rows = lastColumns === terminalColumns ? renderedLines.length : renderedLines.reduce((sum, line) => sum + Math.max(1, Math.ceil(width(line) / terminalColumns)), 0);
      if (rows > 0) stdout.write(`\x1b[${rows}A\r\x1b[0J`);
    }

    function draw() {
      filter();
      erase();
      const lines = render(layout(), {
        choices, cursor: getCursor(), cursorPos, displayIndices, filteredIndices,
        total: selectableIndices.length, searching, query, message, options, labelWidth,
      });
      renderedLines = lines;
      lastColumns = stdout.columns || 80;
      stdout.write(lines.join('\n') + '\n');
    }

    // Pasted text emits many keypresses in one turn; paint only the final state.
    function scheduleDraw() {
      if (drawScheduled || done) return;
      drawScheduled = true;
      queueMicrotask(() => {
        drawScheduled = false;
        if (!done) draw();
      });
    }

    const restoreCursor = () => stdout.write('\x1b[?25h');
    const terminate = () => { cleanup(); process.exit(143); };
    const hangup = () => { cleanup(); process.exit(129); };

    function cleanup() {
      if (done) return;
      done = true;
      try {
        process.stdin.setRawMode(false);
      } catch { /* TTY may already be restored. */ }
      process.stdin.removeListener('keypress', onKeypress);
      process.stdin.pause();
      stdout.removeListener('resize', scheduleDraw);
      process.removeListener('exit', restoreCursor);
      process.removeListener('SIGTERM', terminate);
      process.removeListener('SIGHUP', hangup);
      restoreCursor();
    }

    function onKeypress(str, key = {}) {
      if (done) return;
      const bindings = key.ctrl ? options.shortcuts : options.keys;
      const shortcut = bindings && Object.hasOwn(bindings, key.name) && bindings[key.name];
      if (shortcut) {
        filter();
        const value = shortcut(choices[getCursor()]?.value);
        if (value === undefined) return;
        erase();
        cleanup();
        resolve(value);
        return;
      }
      if (!searching && key.name === 'escape' && options.back) {
        erase();
        cleanup();
        reject(new Cancelled());
        return;
      }
      if ((key.ctrl && key.name === 'c') || (!searching && (key.name === 'escape' || (!options.typeAll && str === 'q')))) {
        cleanup();
        stdout.write('\n');
        process.exit(0);
        return;
      }
      if (key.name === 'escape') {
        searching = false;
        updateQuery('');
        return;
      }
      const printable = str && !key.ctrl && !key.meta && !/[\x00-\x1f\x7f-\x9f]/u.test(str);
      if (printable && (searching || options.typeAll || !['j', 'k'].includes(str))) {
        if (!searching && str === '/') scheduleDraw();
        else updateQuery(query + str);
        searching = true;
        return;
      }
      filter();
      let next = cursorPos;
      if (key.name === 'up' || (!searching && !options.typeAll && str === 'k')) next--;
      else if (key.name === 'down' || (!searching && !options.typeAll && str === 'j')) next++;
      else if (key.name === 'home') next = 0;
      else if (key.name === 'end') next = filteredIndices.length - 1;
      else if (key.name === 'pageup') next -= layout().visible;
      else if (key.name === 'pagedown') next += layout().visible;
      else if (key.name === 'return' || key.name === 'enter') {
        const choice = choices[getCursor()];
        if (!choice) return;
        erase();
        cleanup();
        if (!options.compact) stdout.write(clip(`  ${green('✓')} ${message ? message + '  ' : ''}${bold(plain(choice.name))}`, layout().size) + '\n');
        resolve(choice.value);
        return;
      } else if (key.name === 'backspace' && searching) {
        updateQuery(backspace(query));
        return;
      } else if (key.ctrl && key.name === 'u' && searching) {
        updateQuery('');
        return;
      }
      next = Math.max(0, Math.min(next, filteredIndices.length - 1));
      if (next !== cursorPos) { cursorPos = next; scheduleDraw(); }
    }

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKeypress);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    stdout.on('resize', scheduleDraw);
    process.once('exit', restoreCursor);
    process.once('SIGTERM', terminate);
    process.once('SIGHUP', hangup);
    stdout.write('\x1b[?25l');
    draw();
  });
}
