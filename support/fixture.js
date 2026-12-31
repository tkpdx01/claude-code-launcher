import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-upgrade-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = (relative) => path.join(root, relative);
  const write = (relative, data) => {
    fs.mkdirSync(path.dirname(file(relative)), { recursive: true });
    fs.writeFileSync(file(relative), typeof data === 'string' ? data : JSON.stringify(data));
  };
  function run(source, input = '', env = {}) {
    return spawnSync(process.execPath, ['--input-type=module', '-e', `
      import os from 'node:os';
      import fs from 'node:fs';
      import path from 'node:path';
      import assert from 'node:assert/strict';
      os.homedir = () => process.env.CCC_TEST_HOME;
      const root = os.homedir();
      const store = await import('./src/store.js');
      globalThis.fetch = async () => ({ ok: true, json: async () => ({ data: [{ id: 'listed-model' }] }) });
      ${source}
    `], { cwd: new URL('../', import.meta.url), env: { ...process.env, CCC_TEST_HOME: root, ...env },
      input, encoding: 'utf8', timeout: 10000 });
  }
  const cli = (args, input = '', env = {}) => run(`process.argv = [process.execPath, 'index.js', ...${JSON.stringify(args)}]; await import('./index.js');`, input, env);
  function fakeCli(command) {
    write(`bin/${command}.js`, 'process.stdout.write(JSON.stringify({ result: "ok", args: process.argv.slice(2) }) + "\\n");');
    if (process.platform === 'win32') write(`bin/${command}.cmd`, `@"${process.execPath}" "${file(`bin/${command}.js`)}" %*\r\n`);
    else {
      write(`bin/${command}`, `#!${process.execPath}\n` + fs.readFileSync(file(`bin/${command}.js`), 'utf8'));
      fs.chmodSync(file(`bin/${command}`), 0o700);
    }
  }
  return { root, file, write, run, cli, fakeCli };
}

export const ok = (result) => assert.equal(result.status, 0, result.stderr || result.error?.message || result.stdout);
export const seedCodex = (f, name = 'demo', config = 'model = "custom-unlisted"\n') => {
  f.write(`.ccc/codex-profiles/${name}/auth.json`, { OPENAI_API_KEY: 'old-complete-secret-123456' });
  f.write(`.ccc/codex-profiles/${name}/config.toml`, config);
};
