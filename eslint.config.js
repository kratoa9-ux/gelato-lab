import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'src/**/*', 'server.ts', 'tests/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
