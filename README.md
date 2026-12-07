# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## Créditos de imágenes

- Logo y escudo de la UNCP: [Logo UNCP.png](https://commons.wikimedia.org/wiki/File:Logo_UNCP.png) y [Escudo UNCP.png](https://commons.wikimedia.org/wiki/File:Escudo_UNCP.png), Wikimedia Commons. `src/assets/main-logo.png` es una versión para fondos claros compuesta a partir del escudo.
- `public/images/uncp-campus.jpg`: [UNCP.jpg](https://commons.wikimedia.org/wiki/File:UNCP.jpg), Wikimedia Commons, CC BY-SA 4.0.
- `public/images/uncp-facultad-medicina.jpg`: [Facultad de medicina huamana uncp.jpg](https://commons.wikimedia.org/wiki/File:Facultad_de_medicina_huamana_uncp.jpg), Wikimedia Commons, CC BY-SA 4.0 (recortada).
- Resto de fotografías: [Unsplash](https://unsplash.com/license).

## Módulos de UNCP Accesible

Comunicados accesibles, Orientación en el campus, Reporte de barreras y Ajustes razonables. Para activarlos, ejecuta una vez `supabase/modulos-uncp-accesible.sql` en el SQL Editor de Supabase. La trazabilidad de requisitos (RF, RNF y WCAG) está en [docs/uncp-accesible-requisitos.md](docs/uncp-accesible-requisitos.md) y la prueba automatizada en `scripts/check-modules.mjs`.
