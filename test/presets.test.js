import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fixture, ok, seedCodex } from '../support/fixture.js';
import { getPreset, PRESETS, providerFor, claudeModel, withClaudeModel } from '../src/providers.js';
import { getClaudeProfileEnv } from '../src/env.js';
import { mergeClaudeSettings } from '../src/claude-settings.js';
import { modelChoices, fetchModels, modelsUrl } from '../src/models.js';
import { presetChoices } from '../src/commands/new.js';
import { tomlText } from '../src/toml.js';

const read = (file) => fs.readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file));

test('preset IDs, labels and client-specific endpoints round trip without ambiguous matches', () => {
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  assert.equal(presetChoices().length, PRESETS.length);
  for (const preset of PRESETS) {
    assert.equal(providerFor(preset.codex ? 'codex' : 'claude', preset.url + '/'), preset);
    assert.equal(getPreset(preset.id), preset);
    if (!preset.custom) assert.ok(preset.models?.length, preset.id);
    const url = new URL(preset.url);
    assert.equal(url.protocol, preset.local ? 'http:' : 'https:');
    if (preset.local) assert.equal(url.hostname, 'localhost');
  }
  assert.equal(providerFor('claude', 'https://api.deepseek.com.evil.test/anthropic').id, 'claude');
  assert.equal(providerFor('claude', 'https://api.deepseek.com').id, 'claude');
  assert.equal(providerFor('codex', 'https://api.deepseek.com/anthropic').id, 'codex');
  assert.equal(providerFor('claude', 'https://api.kimi.com/coding').id, 'kimi-code');
});

test('new --list and an empty profile listing leave a fresh home unchanged', (t) => {
  const f = fixture(t);
  const result = f.cli(['new', '--list']);
  ok(result);
  for (const preset of PRESETS) assert.ok(result.stdout.includes(preset.id));
  assert.doesNotMatch(result.stdout, /deepseek-chat|deepseek-reasoner/);
  ok(f.cli(['list']));
  assert.equal(fs.existsSync(f.file('.ccc')), false);
});

test('new creates a ready-to-use DeepSeek Flash profile without a lookup, then edits only its model', (t) => {
  const f = fixture(t);
  const result = f.cli(['new', 'ds', '--preset', 'deepseek'], 'demo-secret\n');
  ok(result);
  assert.doesNotMatch(result.stdout + result.stderr, /demo-secret/);
  const file = f.file('.ccc/profiles/ds.json');
  const saved = json(file);
  assert.deepEqual(saved, {
    type: 'deepseek', model: 'deepseek-flash', apiUrl: 'https://api.deepseek.com/anthropic', apiKey: 'demo-secret',
  });
  const before = read(file);
  const list = f.cli(['list']);
  assert.match(list.stdout, /ds.*DeepSeek.*deepseek-flash/);
  assert.doesNotMatch(list.stdout, /demo-secret/);
  for (const model of ['', '  ', 'bad\nmodel']) {
    assert.equal(f.cli(['edit', 'ds', '--model', model]).status, 1);
    assert.equal(read(file), before);
  }
  ok(f.cli(['edit', 'ds', '--model', 'deepseek-v4-pro']));
  assert.deepEqual(json(file), { ...saved, model: 'deepseek-v4-pro' });
  assert.match(f.cli(['show', 'ds']).stdout, /deepseek-v4-pro/);
});

test('all built-in Claude services save their own model and never inherit another API credential', (t) => {
  const f = fixture(t);
  for (const p of PRESETS.filter((p) => !p.custom && !p.codex)) {
    const result = f.cli(['new', p.id, '--preset', p.id], p.local ? '' : 'test-credential\n');
    ok(result);
    const saved = json(f.file(`.ccc/profiles/${p.id}.json`));
    assert.equal(saved.apiUrl, p.url);
    assert.equal(saved.model, p.models[0]);
    const { env } = mergeClaudeSettings({
      env: { ANTHROPIC_API_KEY: 'old-1', ANTHROPIC_AUTH_TOKEN: 'old-2', ANTHROPIC_DEFAULT_OPUS_MODEL: 'old' },
    }, saved);
    assert.equal(env.ANTHROPIC_BASE_URL, p.url);
    assert.equal(env.ANTHROPIC_MODEL, p.models[0]);
    assert.equal(env.ANTHROPIC_DEFAULT_OPUS_MODEL, p.models[0]);
    assert.equal(env.CLAUDE_CODE_SUBAGENT_MODEL, p.models[0]);
    assert.equal(env[p.auth || 'ANTHROPIC_AUTH_TOKEN'], p.local || 'test-credential');
    assert.equal(env[p.auth ? 'ANTHROPIC_AUTH_TOKEN' : 'ANTHROPIC_API_KEY'], '');
  }
});

test('Kimi API, Kimi Code and Qwen account types do not share credentials or model IDs', () => {
  assert.equal(getPreset('kimi').url, 'https://api.moonshot.cn/anthropic');
  assert.equal(getPreset('kimi').models[0], 'kimi-k3.2-flash');
  assert.equal(getPreset('kimi-code').models[0], 'k3.2-flash');
  assert.equal(getPreset('kimi-code').auth, 'ANTHROPIC_API_KEY');
  assert.equal(getPreset('qwen').url, 'https://dashscope.aliyuncs.com/apps/anthropic');
  assert.equal(getPreset('qwen-coding').models[0], 'qwen3.7-plus');
  assert.equal(getPreset('qwen-token').models[0], 'auto');
});

test('custom models, old IDs and explicit role choices survive until deliberately changed', () => {
  const preset = getPreset('deepseek');
  const profile = {
    type: 'deepseek', model: 'deepseek-chat', apiUrl: preset.url, apiKey: 'test',
    env: { ANTHROPIC_MODEL: 'my-id', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'separate-model', EXTRA: 'ok' },
    settings: { model: 'stale', env: { ANTHROPIC_MODEL: 'other-id' } },
  };
  assert.equal(claudeModel(profile), 'my-id');
  for (const id of ['my-id', 'deepseek-chat', 'deepseek-v4-pro', '__manual__']) {
    const opts = modelChoices(preset, id);
    assert.equal(opts.filter((p) => p.value === id).length, 1);
    assert.equal(opts[0].value, 'deepseek-flash');
    assert.equal(typeof opts.at(-1).value, 'symbol');
  }
  const changed = withClaudeModel(profile, 'new-id');
  assert.equal(claudeModel(changed), 'new-id');
  assert.equal(getClaudeProfileEnv(changed).ANTHROPIC_MODEL, 'new-id');
  assert.equal(getClaudeProfileEnv(changed).ANTHROPIC_DEFAULT_HAIKU_MODEL, 'separate-model');
  assert.equal(changed.settings.model, 'new-id');
  assert.equal(changed.env.EXTRA, 'ok');
  assert.equal(claudeModel(profile), 'my-id');
});

test('new allows custom models and preserves customized DeepSeek endpoints during edits', (t) => {
  const f = fixture(t);
  ok(f.cli(['new', 'demo', '--preset', 'deepseek', '--model', 'custom-id'], 'test-secret\n'));
  const file = f.file('.ccc/profiles/demo.json');
  const custom = { ...json(file), apiUrl: 'https://example.test/gateway', extra: { project: 'demo' } };
  f.write('.ccc/profiles/demo.json', custom);
  ok(f.cli(['edit', 'demo', '--model', 'deepseek-flash']));
  assert.deepEqual(json(file), { ...custom, model: 'deepseek-flash' });
  ok(f.cli(['edit', 'demo'], 'another-key\n\n'));
  assert.equal(json(file).apiUrl, custom.apiUrl);
});

test('explicit preset and model arguments reject typos without saving any profile', (t) => {
  const f = fixture(t);
  for (const args of [['--preset'], ['--preset', 'bogus'], ['--preset', 'glm', '--preset', 'kimi'],
    ['--model'], ['--model', ''], ['--typo'], ['--preset', '--model']]) {
    const result = f.cli(['new', 'bad', ...args], 'private-data\n');
    assert.equal(result.status, 1, args.join(' '));
    assert.doesNotMatch(result.stdout + result.stderr, /private-data/);
  }
  assert.equal(fs.existsSync(f.file('.ccc/profiles/bad.json')), false);
});

test('Codex presets use Responses routes while local choices require no cloud API key', (t) => {
  const f = fixture(t);
  for (const [id, url] of [['deepseek-codex', 'https://api.deepseek.com'],
    ['ollama-codex', 'http://localhost:11434/v1'], ['lmstudio-codex', 'http://localhost:1234/v1']]) {
    ok(f.cli(['new', id, '--preset', id], id === 'deepseek-codex' ? 'example-key\n' : ''));
    const file = f.file(`.ccc/codex-profiles/${id}/config.toml`);
    const text = read(file);
    const prefix = ['model_providers', tomlText(text, ['model_provider'])];
    assert.equal(tomlText(text, [...prefix, 'base_url']), url);
    assert.equal(tomlText(text, [...prefix, 'wire_api']), 'responses');
    assert.equal(tomlText(text, ['model']), getPreset(id).models[0]);
  }
});

test('Codex model change keeps auth, custom routing, MCP settings, sessions and unrelated files unchanged', (t) => {
  const f = fixture(t);
  const toml = 'model = "original"\nmodel_provider = "mine"\n[model_providers.mine]\nbase_url = "https://example.test/v1"\n[mcp_servers.test]\ncommand = "foo"\n';
  seedCodex(f, 'work', toml);
  const base = '.ccc/codex-profiles/work/';
  f.write(base + 'auth.json', { auth_mode: 'chatgpt', tokens: { id_token: 'test-only' } });
  f.write(base + 'sessions/a.jsonl', 'session-data');
  const auth = read(f.file(base + 'auth.json'));
  ok(f.cli(['edit', 'work', '--model', 'other']));
  assert.equal(read(f.file(base + 'config.toml')), toml.replace('"original"', '"other"'));
  assert.equal(read(f.file(base + 'auth.json')), auth);
  assert.equal(read(f.file(base + 'sessions/a.jsonl')), 'session-data');
});

test('slim Codex model edit and details do not materialize or rewrite the profile', (t) => {
  const f = fixture(t);
  const original = { type: 'codex', apiKey: 'example', model: 'one', note: 'retained' };
  f.write('.ccc/profiles/slim.json', original);
  ok(f.cli(['edit', 'slim', '--model', 'two']));
  const shown = f.cli(['show', 'slim']);
  ok(shown);
  assert.match(shown.stdout, /two/);
  assert.deepEqual(json(f.file('.ccc/profiles/slim.json')), { ...original, model: 'two' });
  assert.equal(fs.existsSync(f.file('.ccc/codex-profiles/slim')), false);
});

test('model discovery handles Ollama and OpenAI lists, rejects redirects and never prints error bodies', async (t) => {
  const previous = globalThis.fetch;
  t.after(() => { globalThis.fetch = previous; });
  const url = modelsUrl('https://example.test/v1/');
  assert.equal(url, 'https://example.test/v1/models');
  assert.equal(modelsUrl('https://example.test/models?a=1'), 'https://example.test/models?a=1');
  assert.throws(() => modelsUrl('file:///tmp/demo'));
  for (const body of [{ data: [{ id: 'z' }, null, { id: 'a' }, { id: ' z ' }, { id: '\x1b[2J' }] },
    { models: [{ name: 'z' }, { model: 'a' }, {}] }]) {
    globalThis.fetch = async (_, options) => {
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers.Authorization, undefined);
      return { ok: true, json: async () => body };
    };
    assert.deepEqual(await fetchModels(url), ['a', 'z']);
  }
  globalThis.fetch = async () => ({ ok: false, status: 401, text: async () => 'private-credential' });
  await assert.rejects(fetchModels(url), { message: 'HTTP 401' });
});

test('an explicit preset suggests ds, and will never replace an unreadable configuration', (t) => {
  const f = fixture(t);
  ok(f.cli(['new', '--preset', 'deepseek'], 'sample\n'));
  assert.equal(json(f.file('.ccc/profiles/ds.json')).model, 'deepseek-flash');
  f.write('.ccc/profiles/broken.json', '{ unfinished');
  f.write('.ccc/codex-profiles/incomplete/sessions/log', 'saved session');
  for (const name of ['broken', 'incomplete']) {
    const result = f.cli(['new', name, '--preset', 'deepseek'], 'y\nsample\n');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Cannot replace/);
    assert.equal(f.cli(['edit', 'ds'], '\n' + name + '\n').status, 1);
  }
  assert.equal(read(f.file('.ccc/profiles/broken.json')), '{ unfinished');
  assert.equal(read(f.file('.ccc/codex-profiles/incomplete/sessions/log')), 'saved session');
  assert.equal(json(f.file('.ccc/profiles/ds.json')).apiKey, 'sample');
});

test('displaying and editing saved URLs hides embedded credentials and query parameters', (t) => {
  const f = fixture(t);
  const apiUrl = 'https://test:private-pass@example.test/base?key=sensitive-query#fragment';
  const original = { apiUrl, apiKey: 'test-credential', settings: { env: { ENDPOINT: apiUrl } } };
  f.write('.ccc/profiles/demo.json', original);
  for (const args of [['show', 'demo'], ['list'], ['edit', 'demo']]) {
    const result = f.cli(args, '\n\n\n');
    ok(result);
    assert.match(result.stdout, /https:\/\/example\.test\/base/);
    assert.doesNotMatch(result.stdout + result.stderr, /private-pass|sensitive-query|fragment|test-credential/);
  }
  assert.deepEqual(json(f.file('.ccc/profiles/demo.json')), original);
  seedCodex(f, 'cd', 'model_provider = "mine"\n[model_providers.mine]\nbase_url = "' + apiUrl + '"\n');
  const shown = f.cli(['show', 'cd']);
  ok(shown);
  assert.doesNotMatch(shown.stdout, /private-pass|sensitive-query|fragment/);
});

test('a new endpoint requires a new key and missing model arguments leave original data intact', (t) => {
  const f = fixture(t);
  const original = { type: 'claude', apiKey: 'old-demo', apiUrl: 'https://first.test' };
  f.write('.ccc/profiles/p.json', original);
  const readProfile = () => json(f.file('.ccc/profiles/p.json'));
  for (const args of [['edit', 'p', '--model'], ['edit', 'p', '--model', '--model'], ['edit', 'p']]) {
    assert.equal(f.cli(args, 'https://second.test\n\n\n').status, 1);
    assert.deepEqual(readProfile(), original);
  }
  ok(f.cli(['edit', 'p'], 'https://second.test\nnew-demo\n\n'));
  assert.deepEqual(readProfile(), { ...original, apiUrl: 'https://second.test', apiKey: 'new-demo' });
});
