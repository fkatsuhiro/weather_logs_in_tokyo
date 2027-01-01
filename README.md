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

Cloudflare Pages の GitHub 連携でデプロイします。`main` への push で本番が、PR のブランチへの push でプレビューが更新されます。
天気データは GitHub Actions (`.github/workflows/weather_update.yml`) が毎日コミットし、その push でサイトが再ビルドされます。

Wrangler でのアップロード (Direct Upload) 用のプロジェクトは作らないでください。あとから Git 連携に変更できません。

### 1. プロジェクトを作成して連携する (初回のみ)

Cloudflare ダッシュボードの Workers & Pages から Pages のプロジェクトを作成し、Git リポジトリのインポートを選びます。
GitHub 側の権限は「Only select repositories」でこのリポジトリだけを許可してください。

| 項目 | 値 |
| --- | --- |
| Project name | `weather-statistics` (`wrangler.jsonc` の `name` と合わせる) |
| Production branch | `main` |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| 環境変数 | `PNPM_VERSION` = `10.33.0` |

Node.js のバージョンは `.node-version` で指定しています。

### 2. 確認してから切り替える

1. PR のプレビュー URL で表示を確認してからマージします。マージ前の本番は正しく表示されません。
2. 本番 URL の表示を確認します。
3. 翌日のデータ更新がサイトに反映されることを確認します。

### 3. GitHub Pages を停止する

上の確認が済んだら、リポジトリの Settings > Pages で公開を停止します
(Source が GitHub Actions の場合は、公開中のサイトのメニューから Unpublish site を選びます)。
マージ後の GitHub Pages は更新されません。
旧 URL (`/weather_statistics/` や `/weather_logs_in_tokyo/`) からの自動転送はないため、リンクを掲載している場合は差し替えてください。

### ローカルでのプレビュー

```bash
pnpm run build
pnpm exec wrangler pages dev
```

http://localhost:8788 で確認できます。Cloudflare へのログインは不要です。
