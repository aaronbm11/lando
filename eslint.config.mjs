import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const FORBIDDEN_IN_DOMAIN = '^(express|mongodb|zod)(\\u002F|$)';
const PURITY_MESSAGE = 'domain must not depend on express, mongodb or zod.';

export default defineConfig(
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
  {
    files: ['src/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ regex: FORBIDDEN_IN_DOMAIN, message: PURITY_MESSAGE }],
        },
      ],
      // no-restricted-imports misses import('zod') and import('mongodb').Db
      'no-restricted-syntax': [
        'error',
        ...['ImportExpression', 'TSImportType'].map((node) => ({
          selector: `${node}[source.value=/${FORBIDDEN_IN_DOMAIN}/]`,
          message: PURITY_MESSAGE,
        })),
      ],
    },
  },
);
