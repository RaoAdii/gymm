module.exports = {
  root: true,
  env: { es2022: true, node: true, jest: true },
  extends: [
    '../../.eslintrc.cjs',
    'plugin:@nestjs/recommended',
  ],
  parserOptions: {
    project: ['./tsconfig.json', '../../tsconfig.base.json'],
    tsconfigRootDir: __dirname,
  },
  rules: {
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@nestjs/no-circular-dependencies': 'warn',
  },
  ignorePatterns: ['node_modules/', 'dist/', 'prisma/', '*.config.*', '*.md'],
};