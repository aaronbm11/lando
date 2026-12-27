import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const PURITY_RULES = ['no-restricted-imports', 'no-restricted-syntax'];
const PROMISE_RULES = ['@typescript-eslint/no-floating-promises'];

// Typed linting needs names of real files. Their content is never touched.
const DOMAIN_FILE = 'src/radar/domain/coordinates.ts';
const INFRASTRUCTURE_FILE = 'src/radar/infrastructure/radar-request.ts';

const IMPURE_DOMAIN_CODE = [
  `import express from 'express'; export const app = express;`,
  `import { ObjectId } from 'mongodb'; export const id = ObjectId;`,
  `import { z } from 'zod'; export const schema = z;`,
  `import { z } from 'zod/v4'; export const schema = z;`,
  `import type { Db } from 'mongodb'; export type Database = Db;`,
  `export const load = () => import('zod');`,
  `export type Database = import('mongodb').Db;`,
];
const ZOD_CODE = `import { z } from 'zod'; export const schema = z;`;
const SAVE = 'async function save(): Promise<void> {}';
const FLOATING_CODE = `${SAVE} export function run() { save(); }`;
const AWAITED_CODE = `${SAVE} export async function run() { await save(); }`;

const SAMPLES = [
  ...IMPURE_DOMAIN_CODE.map((code) => ({ code, filePath: DOMAIN_FILE })),
  ...[ZOD_CODE, FLOATING_CODE, AWAITED_CODE].map((code) => ({
    code,
    filePath: INFRASTRUCTURE_FILE,
  })),
];

const LINT_SCRIPT = `
  const { ESLint } = require('eslint');
  const samples = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
  (async () => {
    const eslint = new ESLint();
    const messages = [];
    for (const { code, filePath } of samples) {
      const [result] = await eslint.lintText(code, { filePath });
      messages.push(result.messages);
    }
    process.stdout.write(JSON.stringify(messages));
  })();
`;

interface LintMessage {
  ruleId: string | null;
  fatal?: boolean;
  message: string;
}

const messagesBySample = new Map<string, LintMessage[]>();

function sampleKey(filePath: string, code: string): string {
  return `${filePath}: ${code}`;
}

// A single ESLint process, with the real project config, checks every sample.
beforeAll(() => {
  const { stdout, stderr } = spawnSync(process.execPath, ['-e', LINT_SCRIPT], {
    cwd: ROOT,
    input: JSON.stringify(SAMPLES),
    encoding: 'utf8',
  });
  if (!stdout) {
    throw new Error(`ESLint did not run: ${stderr}`);
  }

  const messages = JSON.parse(stdout) as LintMessage[][];
  SAMPLES.forEach(({ code, filePath }, index) => {
    messagesBySample.set(sampleKey(filePath, code), messages[index]);
  });
}, 30_000);

function violations(rules: string[], code: string, filePath: string): number {
  const messages = messagesBySample.get(sampleKey(filePath, code));
  if (!messages) {
    throw new Error(`Code not linted: ${code}`);
  }
  const fatal = messages.find((message) => message.fatal);
  if (fatal) {
    throw new Error(`ESLint could not analyse the code: ${fatal.message}`);
  }
  return messages.filter(({ ruleId }) => rules.includes(ruleId ?? '')).length;
}

describe('domain purity lint rule', () => {
  it.each(IMPURE_DOMAIN_CODE)('rejects in domain: %s', (code) => {
    expect(violations(PURITY_RULES, code, DOMAIN_FILE)).toBe(1);
  });

  it('accepts zod in infrastructure', () => {
    expect(violations(PURITY_RULES, ZOD_CODE, INFRASTRUCTURE_FILE)).toBe(0);
  });
});

describe('floating promises lint rule', () => {
  it('rejects a promise without await', () => {
    expect(violations(PROMISE_RULES, FLOATING_CODE, INFRASTRUCTURE_FILE)).toBe(
      1,
    );
  });

  it('accepts an awaited promise', () => {
    expect(violations(PROMISE_RULES, AWAITED_CODE, INFRASTRUCTURE_FILE)).toBe(
      0,
    );
  });
});
