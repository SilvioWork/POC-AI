import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'src');
const storageAdapter = join(source, 'persistence', 'local-storage-adapter.ts');
const tsc = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));
const types = spawnSync(process.execPath, [tsc, '--noEmit'], { cwd: root, stdio: 'inherit' });
if (types.error) throw types.error;
if (types.status !== 0) process.exit(types.status ?? 1);

for (const entry of readdirSync(source, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  if (path === storageAdapter) continue;

  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && node.text === 'localStorage') {
      const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
      console.error(`${relative(root, path)}:${line + 1}:${character + 1}: usa LocalSaveRepository; el acceso a localStorage pertenece al adaptador.`);
      process.exitCode = 1;
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
}
if (!process.exitCode) console.log('Lint OK: tipos y reglas propias.');
