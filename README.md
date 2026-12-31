# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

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

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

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
# weather_statistics

## Cloudflare Pages へのデプロイ

GitHub Actions (`.github/workflows/weather_update.yml`) から `wrangler pages deploy` でアップロードします (Direct Upload)。
Cloudflare 側の Git 連携は設定しないでください。日次のデータ更新コミットは `[skip ci]` 付きのため、Git 連携ではデプロイされません。

以下の手順 1〜3 は、この変更を `main` にマージする前に済ませてください。

### 1. Pages プロジェクトを作成する (初回のみ)

```bash
pnpm install
pnpm exec wrangler login
pnpm exec wrangler pages project create weather-statistics --production-branch=main
```

別の名前にする場合は、`wrangler.jsonc` の `name` も合わせて変更してください。
公開 URL はコマンドの出力で確認します。

### 2. API トークンを作成する

Cloudflare ダッシュボードで Custom Token を作成し、権限は **Account > Cloudflare Pages > Edit** のみを付与します。
対象アカウントも、使用するアカウントに限定してください。

### 3. GitHub の Secrets を登録する

リポジトリの Settings > Secrets and variables > Actions に次の 2 つを登録します。値はコミットしないでください。

| 名前 | 値 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | 手順 2 のトークン |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare のアカウント ID |

マージ後のワークフロー実行 (手動実行は `main` を選択) で、デプロイが成功することを確認します。

### ローカルでのプレビュー

```bash
pnpm run build
pnpm exec wrangler pages dev
```

http://localhost:8788 で確認できます。Cloudflare へのログインは不要です。

### 4. GitHub Pages を無効化する

Cloudflare Pages の表示を確認したあと、リポジトリの Settings > Pages で公開を停止します
(Source が GitHub Actions の場合は、公開中のサイトのメニューから Unpublish site を選びます)。
旧 URL (`/weather_statistics/` や `/weather_logs_in_tokyo/`) からの自動転送はないため、リンクを掲載している場合は差し替えてください。
