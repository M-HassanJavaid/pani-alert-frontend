import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/** Without the full React plugin, JSX names look unused to ESLint; this marks them as used. */
const jsxUses = {
  rules: {
    uses: {
      create: (context) => ({
        JSXOpeningElement(node) {
          let { name } = node;
          while (name.type === 'JSXMemberExpression') name = name.object;
          if (name.type === 'JSXIdentifier') context.sourceCode.markVariableAsUsed(name.name, node);
        },
      }),
    },
  },
};

export default [
  { ignores: ['node_modules/', 'dist/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: { 'react-hooks': hooks, jsx: jsxUses },
    rules: {
      'jsx/uses': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-console': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      eqeqeq: ['error', 'smart'],
    },
  },
  {
    // Colours come from tokens.css only.
    files: ['src/**/*.jsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{6}\\b/]',
          message: 'Use a colour token, not a raw hex value.',
        },
      ],
    },
  },
  prettier,
];
