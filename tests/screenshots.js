// The Glassblower's Breath v0.1.0 — capture the evidence set.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [path.join(here, 'render-check.js')], { stdio: 'inherit' });
process.exit(r.status ?? 1);
