import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const electronBin = require('electron');
const nodePtyDir = join(process.cwd(), 'node_modules', 'node-pty');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const shellCmd = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
const shellArgs =
  process.platform === 'win32' ? ['/c', 'echo YOT_PTY_OK'] : ['-c', 'echo YOT_PTY_OK'];

const tempDir = mkdtempSync(join(tmpdir(), 'yot-verify-pty-'));
const entryFile = join(tempDir, 'index.js');

writeFileSync(
  entryFile,
  `
const { app } = require('electron');
const pty = require(${JSON.stringify(nodePtyDir)});

app.whenReady().then(() => {
  const term = pty.spawn(${JSON.stringify(shellCmd)}, ${JSON.stringify(shellArgs)}, {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: process.cwd(),
  });
  let output = '';
  const timer = setTimeout(() => {
    console.error('Timed out waiting for PTY output:', output);
    app.exit(1);
  }, 8000);
  term.onData((data) => {
    output += data;
  });
  term.onExit(({ exitCode }) => {
    clearTimeout(timer);
    if (output.includes('YOT_PTY_OK')) {
      console.log('Verified node-pty in Electron:', process.versions.electron, 'node:', process.versions.node);
      app.exit(0);
    } else {
      console.error('PTY exited without marker, code=', exitCode, 'output=', output);
      app.exit(1);
    }
  });
});
`,
  'utf8',
);

const child = spawn(electronBin, [tempDir], {
  env,
  stdio: 'inherit',
  shell: false,
});

child.on('exit', (code) => {
  rmSync(tempDir, { recursive: true, force: true });
  process.exit(code ?? 1);
});
