import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const mode = process.argv[2] ?? 'dev';
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

let command;
let args;

if (mode === 'smoke') {
  command = require('electron');
  args = ['.', '--smoke-exit'];
} else {
  const electronVitePkgDir = dirname(require.resolve('electron-vite/package.json'));
  const electronViteBin = join(electronVitePkgDir, 'bin', 'electron-vite.js');
  command = process.execPath;
  args = [electronViteBin, mode, ...process.argv.slice(3)];
}

const child = spawn(command, args, {
  stdio: 'inherit',
  env,
  shell: false,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
