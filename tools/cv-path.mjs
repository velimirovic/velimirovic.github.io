/**
 * The CV's path under public/, read straight out of `cv:` in src/app/data/site.data.ts so
 * the build scripts and the link on the page can never point at different files. Parsed
 * rather than imported because the data file is TypeScript and these scripts run on bare
 * Node.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'src', 'app', 'data', 'site.data.ts'), 'utf8');

const match = source.match(/^\s*cv: '([^']+\.pdf)',$/m);
if (!match) {
  throw new Error("No `cv: '....pdf'` entry found in src/app/data/site.data.ts");
}

export const cvPath = match[1];
