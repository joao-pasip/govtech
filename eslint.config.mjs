import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/next-env.d.ts', 'packages/database/generated/**'] },
  ...tseslint.configs.recommended,
);
