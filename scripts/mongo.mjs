import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = `${root}.local`;
mkdirSync(`${dir}/mongo`, { recursive: true });
if (process.argv[2] === 'stop') {
  if (existsSync(`${dir}/mongod.pid`))
    process.kill(Number(readFileSync(`${dir}/mongod.pid`, 'utf8')), 'SIGTERM');
} else {
  const result = spawnSync(
    'mongod',
    [
      '--dbpath',
      `${dir}/mongo`,
      '--bind_ip',
      '127.0.0.1',
      '--port',
      '27019',
      '--logpath',
      `${dir}/mongo.log`,
      '--pidfilepath',
      `${dir}/mongod.pid`,
      '--fork',
    ],
    { stdio: 'inherit' },
  );
  process.exitCode = result.status ?? 1;
}
