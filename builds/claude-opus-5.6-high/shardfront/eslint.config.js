import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error', '@typescript-eslint/no-non-null-assertion': 'off' } },
  {
    // The simulation must stay deterministic and free of client code.
    files: ['src/simulation-core/**', 'src/navigation/**', 'src/world/**', 'src/faction-data/**', 'src/ai/**'],
    rules: {
      'no-restricted-properties': ['error',
        ...['random', 'sin', 'cos', 'tan', 'atan2', 'atan', 'hypot', 'pow', 'exp', 'log'].map((property) => ({
          object: 'Math', property, message: 'Not bit-identical across engines. Use simulation-core/dmath.',
        })),
        { object: 'Date', property: 'now', message: 'Simulation time is measured in ticks.' },
        { object: 'performance', property: 'now', message: 'Simulation time is measured in ticks.' },
      ],
      'no-restricted-imports': ['error', { patterns: ['three', 'three/*', 'react', 'react-dom', '**/renderer/**', '**/ui/**', '**/audio/**'] }],
    },
  },
);
