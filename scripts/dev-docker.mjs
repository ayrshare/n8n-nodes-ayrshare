// Stages the built package where the n8n container's custom-nodes loader
// expects it (package.json + dist/), then starts docker compose.
// See docker-compose.dev.yml for why this layout is required.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const stage = fileURLToPath(new URL('../.n8n-dev/n8n-nodes-ayrshare', import.meta.url));

execSync('npm run build', { stdio: 'inherit', cwd: root });

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(`${root}/package.json`, `${stage}/package.json`);
cpSync(`${root}/dist`, `${stage}/dist`, { recursive: true });

execSync('docker compose -f docker-compose.dev.yml up', { stdio: 'inherit', cwd: root });
