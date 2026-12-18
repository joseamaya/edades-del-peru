import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Simulation code must not reach presentation. */
const SIM_NO_RENDER = [
  {
    group: ['three', 'three/*', 'three/addons/*'],
    message: 'Simulation code must not import Three.js; keep presentation in src/rendering.',
  },
  {
    group: ['**/rendering/*'],
    message: 'Simulation code must not depend on src/rendering; let render read the sim instead.',
  },
];

/** Logic takes the slice of the match it needs (src/game/SimContext.ts), not the whole Game. */
const SIM_NO_GAME = {
  group: ['**/core/Game'],
  message: 'Depend on an interface in src/game/SimContext.ts instead of the whole Game.',
};

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'review/**',
      'video/out/**',
      '.agents/**',
      '.claude/**',
      'coverage/**',
      'public/draco/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Ratchet: no new `any` in src. The files below still carry legacy ones (entity contexts, projectile
      // payloads, three.js shader hooks, window debug hooks); type them and drop them from this list.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': 'off',
      'no-constant-condition': 'off',
    },
  },

  {
    files: ['src/ui/**/*.ts', 'src/core/Config.ts', 'src/core/hotkeys.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/[ÁÉÍÓÚáéíóúÑñ]/]',
          message: 'Move player-facing Spanish UI text to src/i18n/es.ts and use t().',
        },
      ],
    },
  },
  {
    files: ['src/game/**/*.ts', 'src/sim/**/*.ts', 'src/campaign/**/*.ts', 'src/core/types.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [...SIM_NO_RENDER, SIM_NO_GAME] }] },
  },
  {
    // Ratchet: these still take the whole Game. Type them against src/game/SimContext.ts and drop them here.
    files: ['src/game/SaveGame.ts', 'src/campaign/Mission.ts', 'src/campaign/Tutorial.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: SIM_NO_RENDER }] },
  },
  {
    files: [
      'src/entities/Unit.ts',
      'src/entities/Building.ts',
      'src/entities/Projectile.ts',
      'src/entities/ResourceNode.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['three', 'three/*', 'three/addons/*'],
              message: 'Entity simulation must not import Three.js; use its view in src/rendering.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/game/**/*.ts', 'src/entities/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Use the seeded RNG for simulation state; cosmetics use the dedicated FX RNG.',
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.{mjs,ts}', 'video/**/*.mjs', '*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        window: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        location: 'readonly',
        requestAnimationFrame: 'readonly',
        cancelAnimationFrame: 'readonly',
        performance: 'readonly',
        PerformanceObserver: 'readonly',
        URLSearchParams: 'readonly',
        fetch: 'readonly',
        crypto: 'readonly',
        btoa: 'readonly',
        Buffer: 'readonly',
      },
    },
  },
  {
    files: [
      'tests/**/*.ts',
      'scripts/**/*.{mjs,ts}',
      'video/**/*.mjs',
      'src/boot.ts',
      'src/core/EventBus.ts',
      'src/core/Game.ts',
      'src/core/RuntimeController.ts',
      'src/entities/Building.ts',
      'src/entities/Unit.ts',
      'src/rendering/Terrain.ts',
    ],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
);
