import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const ESLINT = path.join(ROOT, 'node_modules/eslint/bin/eslint.js');
const PURITY_RULES = ['no-restricted-imports', 'no-restricted-syntax'];

interface LintResult {
  messages: { ruleId: string | null }[];
}

// ESLint runs as a process so that the test uses the real project config.
function purityViolations(code: string, filename: string): number {
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [ESLINT, '--stdin', '--stdin-filename', filename, '--format', 'json'],
    { cwd: ROOT, input: code, encoding: 'utf8' },
  );
  if (!stdout) {
    throw new Error(`ESLint did not run: ${stderr}`);
  }

  const [result] = JSON.parse(stdout) as LintResult[];
  return result.messages.filter(({ ruleId }) =>
    PURITY_RULES.includes(ruleId ?? ''),
  ).length;
}

describe('domain purity lint rule', () => {
  it.each([
    `import express from 'express'; export const app = express;`,
    `import { ObjectId } from 'mongodb'; export const id = ObjectId;`,
    `import { z } from 'zod'; export const schema = z;`,
    `import { z } from 'zod/v4'; export const schema = z;`,
    `import type { Db } from 'mongodb'; export type Database = Db;`,
    `export const load = () => import('zod');`,
    `export type Database = import('mongodb').Db;`,
  ])('rejects in domain: %s', (code) => {
    expect(purityViolations(code, 'src/radar/domain/example.ts')).toBe(1);
  });

  it('accepts zod in infrastructure', () => {
    const code = `import { z } from 'zod'; export const schema = z;`;

    expect(purityViolations(code, 'src/radar/infrastructure/example.ts')).toBe(
      0,
    );
  });
});
