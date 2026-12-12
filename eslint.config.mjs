// ESLint catches bugs (unused code, unhandled promises, unsafe types); Prettier owns formatting.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'reports/', 'performance/results/'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      // A forgotten "await" on an API call makes a step pass before the response arrives.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // node:test returns a promise per test that the runner itself awaits.
    files: ['tests/**/*.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off' },
  },
  { files: ['scripts/**/*.js', 'cucumber.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  {
    // k6 scripts run in k6's own runtime, which provides these globals.
    files: ['performance/**/*.js'],
    languageOptions: { sourceType: 'module', globals: { __ENV: 'readonly', console: 'readonly' } },
  },
  prettier,
);
