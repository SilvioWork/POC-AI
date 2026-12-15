import { spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uiDir = path.join(root, 'src', 'ui');

function runTypecheck() {
  const result = spawnSync('npx', ['tsc', '--noEmit'], {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

async function collectTsFiles(dir) {
  /** @type {string[]} */
  const files = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return files;
    }
    throw error;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTsFiles(full)));
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

async function assertNoDirectLocalStorageInUi() {
  const files = await collectTsFiles(uiDir);
  const offenders = [];

  for (const file of files) {
    const source = await readFile(file, 'utf8');
    if (/\blocalStorage\b/.test(source)) {
      offenders.push(path.relative(root, file));
    }
  }

  if (offenders.length > 0) {
    console.error(
      'Lint: los componentes de UI no deben acceder a localStorage. Usa LocalSaveRepository.\n' +
        offenders.map((f) => `  - ${f}`).join('\n'),
    );
    process.exit(1);
  }
}

runTypecheck();
await assertNoDirectLocalStorageInUi();
console.log('Lint OK: tipos y reglas propias.');
