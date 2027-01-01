// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // eslint-plugin-import 的 resolver 与 TypeScript 6 不兼容（invalid interface），
    // 关闭 import/* 规则，类型安全由 tsc --noEmit 保证。
    rules: {
      'import/no-unresolved': 'off',
      'import/namespace': 'off',
      'import/default': 'off',
      'import/named': 'off',
      'import/no-named-as-default': 'off',
      'import/no-named-as-default-member': 'off',
      'import/no-duplicates': 'off',
      // 数据加载页沿用 web 端「effect 内同步 setLoading/setError」的固定模式
      'react-hooks/set-state-in-effect': 'off',
    },
    ignores: ['dist/*'],
  },
]);
