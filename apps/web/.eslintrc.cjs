module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  extends: [
    '../../.eslintrc.cjs',
    'next/core-web-vitals',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:jsx-a11y/recommended',
  ],
  parserOptions: {
    project: ['./tsconfig.json', '../../tsconfig.base.json'],
    tsconfigRootDir: __dirname,
  },
  settings: {
    react: {
      version: '18',
    },
  },
  rules: {
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    'jsx-a11y/anchor-is-valid': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  },
  ignorePatterns: ['node_modules/', '.next/', 'out/', '*.config.*', '*.md'],
};