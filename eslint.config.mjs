import vitals from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'drizzle/**', 'coverage/**', 'playwright-report/**', 'test-results/**', 'e2e/.tmp/**', 'public/sw.js', 'mobile/node_modules/**', 'mobile/ios/**', 'mobile/www/**', '.local-out/**', 'mobile/android/**/build/**', 'mobile/android/app/src/main/assets/**', 'scripts/.*'] },
  ...vitals,
  ...ts,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
]

export default config
