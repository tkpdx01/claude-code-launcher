import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Exercise the real keypress decoder with isolated terminal streams and homes.
function runMenu(t, source) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-prompt-test-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const program = String.raw`
    import assert from 'node:assert/strict';
    import { PassThrough, Writable } from 'node:stream';
    import os from 'node:os';
    os.homedir = () => process.env.CCC_PROMPT_HOME;
    const writes = [];
    const rawModes = [];
    const stdin = new PassThrough();
    stdin.isTTY = true;
    stdin.setRawMode = (raw) => rawModes.push(raw);
    const stdout = new Writable({
      write(chunk, encoding, callback) { writes.push(chunk.toString()); callback(); },
    });
    Object.assign(stdout, { isTTY: true, columns: 80, rows: 24 });
    Object.defineProperty(process, 'stdin', { value: stdin });
    Object.defineProperty(process, 'stdout', { value: stdout });
    process.exit = (code) => { throw new Error('Unexpected exit: ' + code); };
    const { select } = await import('./src/prompt.js');
    const { plain, width } = await import('./src/ui.js');
    const tick = () => new Promise((resolve) => setImmediate(resolve));
    const frame = () => plain(writes.at(-1));
    const queryLine = () => frame().split('\n').find((line) => line.startsWith('  │ / '));
    async function press(sequence) { stdin.write(sequence); await tick(); }
    async function escape() {
      // Send the decoded key without waiting for readline's escape timeout.
      stdin.emit('keypress', undefined, { name: 'escape' });
      await tick();
    }
    function assertRestored() {
      assert.equal(rawModes.at(-1), false);
      assert.equal(stdin.isPaused(), true);
      assert.equal(stdin.listenerCount('keypress'), 0);
      assert.equal(stdout.listenerCount('resize'), 0);
      assert.equal(process.listenerCount('SIGTERM'), 0);
      assert.equal(process.listenerCount('SIGHUP'), 0);
      assert.ok(writes.includes('\x1b[?25h'));
    }
    ${source}
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', program], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, CCC_PROMPT_HOME: home, HOME: home, USERPROFILE: home, NO_COLOR: '1', TERM: 'xterm' },
    encoding: 'utf8', timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
}

test('typing filters names and providers with normalized keywords and preserves choice values', (t) => {
  runMenu(t, String.raw`
    const selected = { name: 'Dev Singapore', type: 'codex' };
    const choices = [
      { name: 'Production', description: 'Claude', value: 'prod' },
      { separator: true, name: 'Development group' },
      { name: '\x1b[36mDev Singapore\x1b[39m', description: 'Codex', value: selected },
      { name: 'Dev Claude', description: 'Claude', value: 'dev-claude' },
    ];
    const result = select('Pick', choices, 2);
    const before = writes.length;
    await press('ＣＯＤＥＸ dev');
    assert.match(frame(), /1\/3 matches/);
    assert.match(frame(), /› Dev Singapore/);
    assert.doesNotMatch(frame(), /Production|Dev Claude|Development group/);
    assert.equal(writes.length - before, 2, 'a paste should erase and paint just once');
    await press('\r');
    assert.equal(await result, selected);
    assertRestored();
  `);
});

test('search supports aliases for translated menu actions', (t) => {
  runMenu(t, String.raw`
    const result = select('操作', [
      { name: '启动', description: '启动配置', searchText: 'launch', value: 'launch' },
      { name: '查看', description: '配置详情', searchText: 'show', value: 'show' },
    ]);
    await press('show');
    assert.match(frame(), /› 查看/);
    assert.doesNotMatch(frame(), /启动/);
    await press('\r');
    assert.equal(await result, 'show');
  `);
});

test('j and k still navigate while slash allows searching for j, k, and q', (t) => {
  runMenu(t, String.raw`
    const result = select('Pick', [
      { name: 'Alpha', value: 'a' },
      { name: 'Beta', value: 'b' },
      { name: 'jkq-project', value: 'jkq' },
    ]);
    await press('j');
    assert.match(frame(), /› Beta/);
    await press('k');
    assert.match(frame(), /› Alpha/);
    await press('/jkq');
    assert.match(frame(), /1\/3 matches/);
    assert.match(frame(), /› jkq-project/);
    await press('\r');
    assert.equal(await result, 'jkq');
    assertRestored();
  `);
});

test('empty search results cannot be selected and Escape restores the full menu', (t) => {
  runMenu(t, String.raw`
    let settled = false;
    const result = select('Pick', [
      { name: 'Alpha', value: 'a' },
      { name: 'Beta', value: 'b' },
    ]).then((value) => { settled = true; return value; });
    await press('missing');
    assert.match(frame(), /No matches/);
    assert.match(frame(), /0\/2 matches/);
    await press('\r\x1b[B\x1b[F');
    assert.equal(settled, false);
    await press('\x15');
    assert.match(frame(), /2\/2 matches/);
    await press('beta');
    assert.match(frame(), /› Beta/);
    await escape();
    assert.match(frame(), /Alpha/);
    assert.match(frame(), /› Beta/);
    assert.match(queryLine(), /Type to filter/);
    await press('\r');
    assert.equal(await result, 'b');
    assertRestored();
  `);
});

test('Unicode search and backspace keep combining accents, CJK, and emoji intact', (t) => {
  runMenu(t, String.raw`
    const result = select('Pick', [
      { name: 'Café studio', value: 'accent' },
      { name: 'Cafe light', value: 'ascii' },
      { name: '工具 👩‍💻', value: 'emoji' },
      { name: '配置', value: 'cjk' },
    ]);
    await press('cafe\u0301');
    assert.match(frame(), /1\/4 matches/);
    assert.match(frame(), /› Café studio/);
    await press('\x7f');
    assert.match(queryLine(), /\/ caf▏/);
    assert.match(frame(), /2\/4 matches/);
    await press('\x15👩‍💻');
    assert.match(frame(), /1\/4 matches/);
    await press('\x7f');
    assert.match(queryLine(), /\/ ▏/);
    assert.match(frame(), /4\/4 matches/);
    await press('配置\r');
    assert.equal(await result, 'cjk');
    assertRestored();
  `);
});

test('filtered lists preserve focus and support Home, End, paging, and arrows after resizing', (t) => {
  runMenu(t, String.raw`
    stdout.rows = 12;
    const choices = Array.from({ length: 50 }, (_, i) => ({
      name: 'Item ' + String(i).padStart(2, '0'),
      description: i % 2 ? 'Codex' : 'Claude', value: i,
    }));
    const result = select('Pick', choices, 13);
    await press('codex');
    assert.match(frame(), /› Item 13/);
    await press('\x1b[H');
    assert.match(frame(), /› Item 01/);
    await press('\x1b[6~');
    assert.match(frame(), /› Item 17/);
    await press('\x1b[F');
    assert.match(frame(), /› Item 49/);
    await press('\x1b[5~');
    assert.match(frame(), /› Item 33/);
    Object.assign(stdout, { columns: 32, rows: 8 });
    stdout.emit('resize');
    await tick();
    await press('\x1b[5~');
    assert.match(frame(), /› Item 27/);
    await press('\x1b[A\x1b[B\r');
    assert.equal(await result, 27);
    assertRestored();
  `);
});

test('menus fit terminal width and height and show the tail of long search input', (t) => {
  runMenu(t, String.raw`
    const choices = Array.from({ length: 20 }, (_, i) => ({
      name: '项目' + String(i).padStart(2, '0'), description: 'Codex 👩‍💻', value: i,
    }));
    const result = select('配置搜索', choices, 9);
    for (const [columns, rows] of [[80, 24], [32, 8], [18, 5], [8, 4], [3, 2], [100, 30]]) {
      Object.assign(stdout, { columns, rows });
      stdout.emit('resize');
      await tick();
      const lines = frame().trimEnd().split('\n');
      assert.ok(lines.length <= rows - 1, 'menu exceeds terminal height');
      for (const line of lines) assert.ok(width(line) < columns, 'row wraps at ' + columns + ' columns: ' + line);
      if (columns >= 18) assert.match(frame(), /› 项目09/);
    }
    Object.assign(stdout, { columns: 32, rows: 8 });
    stdout.emit('resize');
    await press('/' + 'x'.repeat(100) + '👩‍💻');
    assert.match(queryLine(), /….*👩‍💻▏/);
    assert.match(frame(), /No matches/);
    for (const line of frame().trimEnd().split('\n')) assert.ok(width(line) < stdout.columns);
    for (const rows of [3, 4]) {
      stdout.rows = rows;
      stdout.emit('resize');
      await tick();
      assert.match(queryLine(), /👩‍💻▏/, 'short terminals must keep the query visible');
      assert.ok(frame().trimEnd().split('\n').length <= rows - 1);
    }
    await press('\x15\r');
    assert.equal(await result, 0);
    assertRestored();
  `);
});

test('quit, Escape, Ctrl+C, and termination signals restore the terminal and cancel pending draws', (t) => {
  runMenu(t, String.raw`
    const exits = [];
    process.exit = (code) => exits.push(code);
    for (const action of ['q', 'escape', 'ctrl-c', 'SIGTERM', 'SIGHUP']) {
      select('Pick', [{ name: 'Alpha', value: 'a' }]);
      if (action === 'q') await press('q');
      else {
        await press('/alpha');
        if (action === 'escape') {
          await escape();
          assert.equal(exits.length, 1, 'first Escape must only clear the search');
          await escape();
        } else if (action === 'ctrl-c') await press('\x03');
        else {
          stdin.write('x'); // This draw must not run after signal cleanup.
          process.emit(action);
          await tick();
          assert.equal(writes.at(-1), '\x1b[?25h');
        }
      }
      assertRestored();
    }
    assert.deepEqual(exits, [0, 0, 0, 143, 129]);
  `);
});

test('secret input hides both old and typed keys and restores the terminal on acceptance or cancellation', (t) => {
  runMenu(t, String.raw`
    const { secretInput } = await import('./src/prompt.js');
    const result = secretInput('API Key:', 'old-secret-never-print');
    await press('new-secret-never-printX\x7f\r');
    assert.equal(await result, 'new-secret-never-print');
    assert.doesNotMatch(writes.join(''), /old-secret-never-print|new-secret-never-print/);
    assert.equal(rawModes.at(-1), false);
    assert.equal(stdin.listenerCount('keypress'), 0);
    const kept = secretInput('API Key:', 'old-secret-never-print');
    await press('\r');
    assert.equal(await kept, 'old-secret-never-print');
    assert.doesNotMatch(writes.join(''), /old-secret-never-print/);
    const exits = [];
    process.exit = (code) => exits.push(code);
    secretInput('API Key:');
    await press('discarded-secret\x03');
    assert.deepEqual(exits, [130]);
    assert.equal(rawModes.at(-1), false);
    assert.equal(stdin.listenerCount('keypress'), 0);
    assert.equal(process.listenerCount('SIGTERM'), 0);
    assert.equal(process.listenerCount('SIGHUP'), 0);
  `);
});

test('profile shortcuts act on the selected profile without consuming ordinary search letters', (t) => {
  runMenu(t, String.raw`
    const result = select('Profiles', [{ name: 'Alpha', value: 'a' }, { name: 'Beta', value: 'b' }], 1, {
      shortcuts: { e: (profile) => ({ action: 'edit', profile }) }, hint: '^E edit',
    });
    await press('\x05');
    assert.deepEqual(await result, { action: 'edit', profile: 'b' });
    assertRestored();
    const search = select('Profiles', [{ name: 'Beta', value: 'b' }, { name: 'Echo', value: 'e' }], 0, {
      shortcuts: { e: (profile) => ({ action: 'edit', profile }) },
    });
    await press('echo\r');
    assert.equal(await search, 'e');
    assertRestored();
  `);
});

test('masked input paints paste once, edits by grapheme, and hides old keys', (t) => {
  runMenu(t, String.raw`
    const { secretInput } = await import('./src/prompt.js');
    const result = secretInput('API Key', 'saved-value');
    assert.equal(rawModes.at(-1), true);
    assert.doesNotMatch(frame(), /\*/);
    const before = writes.length;
    await press('\x1b[200~fresh-key\r\n\x1b[201~');
    assert.equal(writes.length - before, 1);
    assert.match(frame(), / \*{9}$/);
    await press('\x7f');
    assert.match(frame(), / \*{8}$/);
    await press('\x15');
    assert.doesNotMatch(frame(), /\*/);
    await press('汉👩‍💻e\u0301');
    assert.match(frame(), / \*{3}$/);
    await press('\x7f');
    assert.match(frame(), / \*{2}$/);
    stdout.columns = 10;
    stdout.emit('resize');
    await tick();
    await press('z'.repeat(200));
    assert.ok(width(frame().split('\x1b[2K').at(-1)) < 10);
    await press('\r');
    assert.equal(await result, '汉👩‍💻' + 'z'.repeat(200));
    assert.doesNotMatch(writes.join(''), /fresh-key|saved-value|汉|👩|zzz/);
    assert.equal(stdout.listenerCount('resize'), 0);
    assert.equal(rawModes.at(-1), false);
    assert.ok(writes.includes('\x1b[?2004l'));
  `);
});

test('a pasted key followed immediately by Enter is masked before leaving raw mode', (t) => {
  runMenu(t, String.raw`
    const { secretInput } = await import('./src/prompt.js');
    const next = secretInput('API Key');
    await press('a-test-key\r');
    assert.equal(await next, 'a-test-key');
    assert.ok(writes.join('').includes('*'.repeat(10)));
    assert.ok(!writes.join('').includes('a-test-key'));
    const cancelled = secretInput('API Key', 'existing');
    const { Cancelled } = await import('./src/prompt.js');
    const check = assert.rejects(cancelled, Cancelled);
    await press('another');
    await escape();
    await check;
    assert.equal(rawModes.at(-1), false);
    assert.equal(stdin.listenerCount('keypress'), 0);
    assert.equal(stdout.listenerCount('resize'), 0);
  `);
});

test('preset search accepts q and k as first characters and Esc returns to the picker', (t) => {
  runMenu(t, String.raw`
    const { Cancelled } = await import('./src/prompt.js');
    const choices = ['DeepSeek', 'Kimi', 'Qwen'].map((name) => ({ name, value: name }));
    for (const name of ['Kimi', 'Qwen']) {
      const result = select('Service', choices, 0, { typeAll: true, back: true });
      await press(name.toLowerCase() + '\r');
      assert.equal(await result, name);
      assertRestored();
    }
    const back = assert.rejects(select('Service', choices, 0, { back: true }), Cancelled);
    await escape();
    await back;
    assertRestored();
  `);
});

test('profile actions target the current match and never select a missing result', (t) => {
  runMenu(t, String.raw`
    const keys = { right: (p) => p && ['model', p], tab: (p) => p && ['actions', p] };
    for (const [sequence, action] of [['\x1b[C', 'model'], ['\t', 'actions']]) {
      const result = select('CCC', [{ name: 'cc', value: 'cc' }, { name: 'ds', value: 'ds' }], 0, { keys });
      await press('nonsense' + sequence);
      assert.match(frame(), /No matches/);
      await press('\x15ds' + sequence);
      assert.deepEqual(await result, [action, 'ds']);
      assertRestored();
    }
  `);
});

test('local models prefer installed IDs, use the right route and omit inherited credentials', (t) => {
  runMenu(t, String.raw`
    const { chooseModel } = await import('./src/models.js');
    const { getPreset } = await import('./src/providers.js');
    const requests = [];
    globalThis.fetch = async (url, options) => {
      requests.push([String(url), options.headers.Authorization]);
      return { ok: true, json: async () => ({ models: [{ name: 'my-installed-model' }] }) };
    };
    for (const id of ['ollama', 'lmstudio-codex']) {
      const result = chooseModel(getPreset(id), { apiKey: 'cloud-credential' });
      await tick();
      assert.match(frame(), /› my-installed-model.*Available/);
      assert.match(frame(), /Example/);
      await press('\r');
      assert.equal(await result, 'my-installed-model');
      assertRestored();
    }
    assert.deepEqual(requests, [
      ['http://localhost:11434/api/tags', undefined],
      ['http://localhost:1234/v1/models', undefined],
    ]);
  `);
});

test('cloud selection stays offline and only fetches on explicit custom Codex discovery', (t) => {
  runMenu(t, String.raw`
    const { chooseModel } = await import('./src/models.js');
    const { getPreset } = await import('./src/providers.js');
    const requests = [];
    globalThis.fetch = async (url, options) => {
      requests.push([String(url), options.headers.Authorization]);
      return { ok: true, json: async () => ({ data: [{ id: 'from-catalog' }] }) };
    };
    const ds = chooseModel(getPreset('deepseek'), { current: 'deepseek-chat' });
    assert.match(frame(), /› deepseek-chat.*Current/);
    await press('flash\r');
    assert.equal(await ds, 'deepseek-flash');
    const custom = chooseModel(getPreset('codex'), { apiKey: 'test', url: 'https://example.test/v1' });
    assert.deepEqual(requests, []);
    await press('get models\r');
    assert.match(frame(), /from-catalog/);
    await press('catalog\r');
    assert.equal(await custom, 'from-catalog');
    assert.deepEqual(requests, [['https://example.test/v1/models', 'Bearer test']]);
    assertRestored();
  `);
});

test('the main picker searches Qwen and Kimi from the first keystroke and keeps focus after an action', (t) => {
  runMenu(t, String.raw`
    const store = await import('./src/store.js');
    const { mainMenu } = await import('./src/menu.js');
    const { getPreset } = await import('./src/providers.js');
    for (const id of ['kimi', 'qwen']) {
      const p = getPreset(id);
      store.saveClaudeProfile(id, { type: 'claude', apiUrl: p.url, model: p.models[0], apiKey: 'demo' });
    }
    const selections = [];
    const exits = [];
    process.exit = (code) => exits.push(code);
    mainMenu({ show: ([name]) => selections.push(name) }, 'test');
    for (const name of ['qwen', 'kimi']) {
      await press(name + '\x13');
      assert.equal(selections.at(-1), name);
      assert.ok(frame().split('\n').some((line) => line.includes('›') && line.includes(name)));
    }
    assert.deepEqual(exits, []);
    await escape();
    assert.deepEqual(exits, [0]);
    assertRestored();
  `);
});
