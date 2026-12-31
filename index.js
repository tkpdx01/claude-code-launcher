#!/usr/bin/env node

import fs from 'node:fs';
import { parseArgs, isDangerous } from './src/args.js';
import { run } from './src/cli.js';
import { Cancelled } from './src/prompt.js';
import { status } from './src/ui.js';

function version() {
  if (typeof CCC_VERSION !== 'undefined') return CCC_VERSION;
  return JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;
}

const { cmd, rest, flags } = parseArgs(process.argv.slice(2));
if (flags.has('-v') || flags.has('--version') || flags.has('-V')) {
  console.log(version());
} else {
  const action = flags.has('-h') || flags.has('--help') ? 'help' : cmd;
  run(action, rest, { dangerous: isDangerous(flags), version }).catch((error) => {
    if (error instanceof Cancelled) return;
    status('error', error.message);
    process.exitCode = 1;
  });
}
