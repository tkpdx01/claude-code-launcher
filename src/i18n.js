// i18n — English (default) + Chinese, persisted to ~/.ccc/config.json

import fs from 'fs';
import path from 'path';
import { CONFIG_DIR } from './config.js';
import { atomicWrite } from './files.js';

const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

const strings = {
  en: {
    'apply.confirm': 'Apply "{name}" credentials to {target}?',
    'apply.done_claude': 'Applied "{name}" to ~/.claude/settings.json',
    'apply.done_codex': 'Applied "{name}" to ~/.codex/',
    'apply.failed': 'Failed to read profile',
    'apply.hint': 'You can now run `{cmd}` directly.',

    'cleanup.confirm': 'Archive these {count} profiles? Sessions will be preserved.',
    'cleanup.empty': 'Nothing to clean up',
    'cleanup.preview': '{count} profiles would be archived. Add --apply to proceed.',
    'cleanup.usage': 'Usage: ccc cleanup --keep <names...> [--dry-run | --apply [--yes]]',

    'common.apikey_required': 'API key cannot be empty',
    'common.cancelled': 'Cancelled',
    'common.default': '(default)',
    'common.keep_secret': '(Enter to keep current key)',
    'common.no_profiles': 'No profiles yet',
    'common.no_profiles_hint': 'Run ccc new',
    'common.not_exist': 'Profile "{name}" does not exist',
    'common.not_exist_hint': 'Use "ccc list" to see all profiles',
    'common.not_set': '(not set)',
    'common.profile_name': 'Profile name',
    'common.settings_invalid': 'Check the settings in {path} and retry',
    'common.unreadable': 'Cannot read profile "{name}"',

    'default.saved': 'Default profile · {name}',

    'delete.confirm': 'Archive {type} profile "{name}" for recovery?',
    'delete.done': 'Archived {type} profile "{name}"',

    'edit.exists': 'Profile "{name}" already exists',
    'edit.key': 'Change API key',
    'edit.model': 'Change model',
    'edit.rename': 'Rename',
    'edit.renamed': 'Renamed to {name}',
    'edit.updated': 'Saved {name}',
    'edit.url': 'Change endpoint',
    'edit.usage': 'Usage: ccc edit <profile> --model <id>',

    'help.cmd.apply': 'Write to main config (for native launch)',
    'help.cmd.cleanup': 'Preview cleanup or archive with --apply',
    'help.cmd.default': 'Show or set the default profile',
    'help.cmd.delete': 'Archive profile',
    'help.cmd.edit': 'Change model, key, endpoint or name',
    'help.cmd.list': 'List all profiles',
    'help.cmd.model': 'Switch models directly',
    'help.cmd.new': 'Create profile',
    'help.cmd.preset': 'Use a preset',
    'help.cmd.presets': 'List presets and model IDs',
    'help.cmd.restore': 'Restore archived profiles or applied settings',
    'help.cmd.show': 'View details',
    'help.commands': 'Commands:',
    'help.interactive': 'Interactive:',
    'help.interactive.ccc': 'Enter launches · → changes model · Tab opens actions',
    'help.quick': 'Quick launch:',
    'help.quick.args': 'Pass arguments to claude/codex unchanged',
    'help.quick.ddd': 'Claude: --dangerously-skip-permissions / Codex: --dangerously-bypass-approvals-and-sandbox',
    'help.quick.name': 'Launch by name',
    'help.quick.number': 'Launch by index',

    'launch.claude': 'Launch Claude Code: {name}',
    'launch.codex': 'Launch Codex: {name}',
    'launch.deepseek': 'Launch Claude Code (DeepSeek): {name}',
    'launch.failed': 'Launch failed: {msg}',
    'launch.fix_provider': 'Auto-fixed config.toml: renamed reserved provider "openai" → "ccc_openai"',
    'launch.full_access': 'FULL ACCESS — permissions and sandbox disabled',
    'launch.missing': 'Install {client} and make sure it is on your PATH.',

    'list.footer': '{count} profiles, launch: ccc <name> or ccc <number>',

    'menu.apply': 'Apply globally',
    'menu.default': 'Set as default',
    'menu.delete': 'Archive',
    'menu.lang': '中文',
    'menu.new': 'New profile',
    'menu.restore': 'Restore',
    'menu.show': 'Details',

    'models.current': 'Current',
    'models.default': '(default model)',
    'models.discover': 'Get models from this endpoint',
    'models.example': 'Example',
    'models.fetching': 'Fetching model list...',
    'models.id': 'Model ID',
    'models.installed': 'Available',
    'models.invalid': 'Enter a valid model ID',
    'models.local_missing': 'No models found on {service}. Showing examples.',
    'models.manual': 'Enter model ID manually',
    'models.recommended': 'Default',
    'models.select': 'Choose a model',
    'models.unavailable': 'Could not load models. Enter an ID.',
    'models.url': 'Invalid API endpoint',

    'new.alias': 'This name links to an existing session. Use "{name}"',
    'new.anyrouter_1m': 'Enabled 1M context for AnyRouter',
    'new.created': 'Saved {name} · {model}',
    'new.custom': 'Default or custom endpoint',
    'new.exists': 'Profile "{name}" already exists ({type}), overwrite?',
    'new.launch': 'Start {client} now?',
    'new.local': 'Local',
    'new.name_empty': 'Name cannot be empty',
    'new.name_invalid': 'Name contains invalid characters',
    'new.name_long': 'Name too long (max 64)',
    'new.name_reserved': 'Name conflicts with a command keyword',
    'new.occupied': 'Cannot replace an unreadable profile or directory named "{name}".',
    'new.service': 'Choose a service',
    'new.unknown': 'Unknown preset "{id}". Run ccc new --list',
    'new.usage': 'Usage: ccc new [name] [--preset id] [--model id]',

    'pick.apply': 'Choose a profile to apply',
    'pick.delete': 'Choose a profile to archive',
    'pick.edit': 'Choose a profile to edit',
    'pick.show': 'Choose a profile to view',

    'recovery.confirm': 'Restore these files?',
    'recovery.empty': 'No recovery records',
    'recovery.restored': 'Restored',
    'recovery.saved': 'Restore with: ccc restore {id}',
    'recovery.select': 'Select a recovery record:',

    'show.extra_env': 'Extra env',
    'show.settings_overrides': 'Settings overrides',

    'ui.actions': 'Actions',
    'ui.choose': '↑↓ Move   ↵ Choose   Type to search   Esc Back',
    'ui.choose_short': '↵ Choose  Esc Back  ^L 中文',
    'ui.count': '{count} available',
    'ui.endpoint': 'Endpoint',
    'ui.invalid': 'Check config.toml',
    'ui.keys': '↑↓ or j/k move · / search · enter select · q quit',
    'ui.keys_short': '/ search · ↑↓ · ↵ · q',
    'ui.matches': '{count}/{total} matches',
    'ui.model': 'Model',
    'ui.no_matches': 'No matches',
    'ui.profile': 'Profile',
    'ui.profile_keys': '↵ Launch   → Model   Tab Actions   ^N New   / Search   Esc Quit',
    'ui.profile_short': '↵ Run  → Model  Tab More',
    'ui.profiles': 'Profiles',
    'ui.search_hint': 'Type to filter…',
    'ui.search_keys': '↑↓ move · enter select · esc clear · ctrl+u reset',
    'ui.search_keys_short': 'esc clear · ↑↓ · enter',
    'ui.type': 'Provider',
    'ui.workspace': 'Your AI workspace',
  },

  zh: {
    'apply.confirm': '将 "{name}" 凭证应用到 {target}？',
    'apply.done_claude': '已应用「{name}」 到 ~/.claude/settings.json',
    'apply.done_codex': '已应用「{name}」 到 ~/.codex/',
    'apply.failed': '无法读取配置',
    'apply.hint': '现在可以直接运行 `{cmd}` 了',

    'cleanup.confirm': '归档这 {count} 个配置？会话数据将一并保留。',
    'cleanup.empty': '没有需要清理的配置',
    'cleanup.preview': '将归档 {count} 个配置。添加 --apply 执行。',
    'cleanup.usage': '用法：ccc cleanup --keep <名称...> [--dry-run | --apply [--yes]]',

    'common.apikey_required': 'API 密钥不能为空',
    'common.cancelled': '已取消',
    'common.default': '(默认)',
    'common.keep_secret': '（回车保留当前密钥）',
    'common.no_profiles': '还没有配置',
    'common.no_profiles_hint': '运行 ccc new 新建配置',
    'common.not_exist': '找不到配置「{name}」',
    'common.not_exist_hint': '使用 ccc list 查看所有配置',
    'common.not_set': '(未设置)',
    'common.profile_name': '配置名称',
    'common.settings_invalid': '无法从 {path} 读取有效配置，请修复文件后重试',
    'common.unreadable': '无法读取配置「{name}」',

    'default.saved': '默认配置 · {name}',

    'delete.confirm': '将 {type} 配置 "{name}" 移入可恢复归档？',
    'delete.done': '已归档 {type} 配置「{name}」',

    'edit.exists': '配置「{name}」已存在',
    'edit.key': '更换密钥',
    'edit.model': '切换模型',
    'edit.rename': '重命名',
    'edit.renamed': '已重命名为 {name}',
    'edit.updated': '已保存 {name}',
    'edit.url': '修改地址',
    'edit.usage': '用法：ccc edit <配置> --model <模型>',

    'help.cmd.apply': '写入主配置（原生启动可用）',
    'help.cmd.cleanup': '预览清理；添加 --apply 执行归档',
    'help.cmd.default': '查看或设置默认配置',
    'help.cmd.delete': '归档配置',
    'help.cmd.edit': '修改模型、密钥、地址或名称',
    'help.cmd.list': '列出所有配置',
    'help.cmd.model': '直接切换模型',
    'help.cmd.new': '新建配置',
    'help.cmd.preset': '使用预设',
    'help.cmd.presets': '查看预设和模型 ID',
    'help.cmd.restore': '恢复已归档的配置或应用前的设置',
    'help.cmd.show': '查看详情',
    'help.commands': '命令:',
    'help.interactive': '交互模式:',
    'help.interactive.ccc': '回车启动 · → 换模型 · Tab 查看操作',
    'help.quick': '快速启动:',
    'help.quick.args': '将参数原样传递给 claude/codex',
    'help.quick.ddd': 'Claude: --dangerously-skip-permissions / Codex: --dangerously-bypass-approvals-and-sandbox',
    'help.quick.name': '按名称启动',
    'help.quick.number': '按序号启动',

    'launch.claude': '启动 Claude Code: {name}',
    'launch.codex': '启动 Codex: {name}',
    'launch.deepseek': '启动 Claude Code (DeepSeek): {name}',
    'launch.failed': '启动失败: {msg}',
    'launch.fix_provider': '自动修复 config.toml: 重命名保留 provider "openai" → "ccc_openai"',
    'launch.full_access': '完全权限 — 已关闭权限检查和沙箱',
    'launch.missing': '未找到 {client}，请检查安装路径。',

    'list.footer': '{count} 个配置，启动 ccc <name> 或 ccc <number>',

    'menu.apply': '应用到全局',
    'menu.default': '设为默认',
    'menu.delete': '归档',
    'menu.lang': 'English',
    'menu.new': '新建配置',
    'menu.restore': '恢复',
    'menu.show': '查看详情',

    'models.current': '当前',
    'models.default': '(默认模型)',
    'models.discover': '从当前服务获取模型',
    'models.example': '示例',
    'models.fetching': '正在获取模型列表...',
    'models.id': '模型 ID',
    'models.installed': '可用',
    'models.invalid': '请输入有效的模型 ID',
    'models.local_missing': '未从 {service} 获取到模型，下面列出示例。',
    'models.manual': '手动输入模型 ID',
    'models.recommended': '默认',
    'models.select': '选择模型',
    'models.unavailable': '无法获取模型，请输入模型 ID。',
    'models.url': 'API 地址无效',

    'new.alias': '此名称是会话兼容链接，请使用 "{name}"',
    'new.anyrouter_1m': 'AnyRouter 需要 1M 上下文，已自动写入配置',
    'new.created': '已保存 {name} · {model}',
    'new.custom': '官方或自定义地址',
    'new.exists': '配置「{name}」已存在（{type}），是否覆盖？',
    'new.launch': '现在启动 {client}？',
    'new.local': '本地',
    'new.name_empty': '名称不能为空',
    'new.name_invalid': '名称包含无效字符',
    'new.name_long': '名称过长（最多 64 个字符）',
    'new.name_reserved': '名称与命令关键词冲突',
    'new.occupied': '「{name}」已有无法读取的配置或目录，请先检查文件。',
    'new.service': '选择服务',
    'new.unknown': '没有预设「{id}」，运行 ccc new --list 查看',
    'new.usage': '用法：ccc new [名称] [--preset 预设] [--model 模型]',

    'pick.apply': '应用到全局',
    'pick.delete': '归档配置',
    'pick.edit': '编辑配置',
    'pick.show': '查看配置',

    'recovery.confirm': '恢复这些文件？',
    'recovery.empty': '没有可恢复记录',
    'recovery.restored': '已恢复',
    'recovery.saved': '恢复命令：ccc restore {id}',
    'recovery.select': '选择恢复记录：',

    'show.extra_env': '额外环境变量',
    'show.settings_overrides': '设置覆盖项',

    'ui.actions': '操作',
    'ui.choose': '↑↓ 移动   ↵ 选择   输入即搜索   Esc 返回',
    'ui.choose_short': '↵ 选择  Esc 返回  ^L EN',
    'ui.count': '{count} 个可用配置',
    'ui.endpoint': 'API 地址',
    'ui.invalid': '检查 config.toml',
    'ui.keys': '↑↓ 或 j/k 移动 · / 搜索 · enter 选择 · q 退出',
    'ui.keys_short': '/ 搜索 · ↑↓ · ↵ · q',
    'ui.matches': '{count}/{total} 项匹配',
    'ui.model': '模型',
    'ui.no_matches': '没有匹配项',
    'ui.profile': '配置',
    'ui.profile_keys': '↵ 启动   → 换模型   Tab 操作   ^N 新建   / 搜索   Esc 退出',
    'ui.profile_short': '↵ 启动  → 模型  Tab 更多',
    'ui.profiles': '配置库',
    'ui.search_hint': '输入关键词筛选…',
    'ui.search_keys': '↑↓ 移动 · enter 选择 · esc 清除 · ctrl+u 重置',
    'ui.search_keys_short': 'esc 清除 · ↑↓ · enter',
    'ui.type': '服务商',
    'ui.workspace': '你的 AI 工作台',
  },
};

let currentLang;

// Load language from config on init
function readConfig() {
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    return cfg && typeof cfg === 'object' ? cfg : {};
  } catch {
    return {}; // Missing or malformed launcher config falls back to defaults.
  }
}

export function getLang() {
  currentLang ??= readConfig().lang === 'zh' ? 'zh' : 'en';
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang;
  try {
    atomicWrite(CONFIG_PATH, JSON.stringify({ ...readConfig(), lang }, null, 2) + '\n');
  } catch { /* A read-only home only loses persistence, not the session switch. */ }
}

// Translate with optional interpolation: t('key', { name: 'foo' })
export function t(key, vars) {
  const s = strings[getLang()]?.[key] || strings.en[key] || key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}
