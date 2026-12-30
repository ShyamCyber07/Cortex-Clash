/**
 * One-command local run: backend (in-memory MongoDB, no setup needed)
 * + frontend dev server. Usage from repo root:  npm run dev
 * Ctrl+C stops both.
 */
const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'server', cwd: path.join(root, 'server'), args: ['run', 'dev:mem'] },
  { name: 'client', cwd: path.join(root, 'client'), args: ['run', 'dev'] },
].map(({ name, cwd, args }) => {
  const proc = spawn(npm, args, { cwd, shell: process.platform === 'win32' });
  const tag = (chunk) => process.stdout.write(`[${name}] ${chunk}`);
  proc.stdout.on('data', tag);
  proc.stderr.on('data', tag);
  proc.on('exit', (code) => {
    console.log(`[${name}] exited (${code}). Stopping the other process...`);
    shutdown(code ?? 0);
  });
  return proc;
});

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of procs) { try { p.kill(); } catch { /* already gone */ } }
  setTimeout(() => process.exit(code), 400);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('Cortex Clash starting...');
console.log('  Frontend: http://localhost:5173');
console.log('  Backend:  http://localhost:5000 (in-memory DB, resets on restart)');
