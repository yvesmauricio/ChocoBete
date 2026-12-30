// Trava mínima de qualidade: variável/import morto e código inalcançável.
// Não é formatação — estilo visual quem guarda é o check:estilo.
export default [
  { ignores: ['src/vendor/**', 'src/assets/cardapio-publico.js'] }, // cardapio-publico: funções globais chamadas por onclick no HTML gerado
  {
    files: ['src/**/*.js', 'functions/**/*.js', 'scripts/**/*.mjs', 'tests/**/*.mjs', 'vite.config.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-unreachable': 'error',
    },
  },
]
