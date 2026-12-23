# Web Animation Sandbox

React と TypeScript でインタラクティブな Web アニメーションを開発・確認するためのリポジトリです。デモは `src/App.tsx` から起動し、他の React プロジェクトに移植できる機能は `src/agent_component/` にまとめています。

## Features

- **WorldMap** — WebGPU で六角柱の立体地図を描画します。装飾アイコン、経路、雲、タイトルを重ね、地形変形、カメラ操作、マーカー選択、説明パネルを確認できます。ファイル構成、プロパティ、移植手順は [WorldMap README](src/agent_component/features/world_map/README.md) を参照してください。

## 主要ライブラリとツール

| 用途         | ライブラリ・ツール                  |
| ------------ | ----------------------------------- |
| UI・言語     | React、React DOM、TypeScript        |
| 3D 描画      | Three.js、React Three Fiber、WebGPU |
| アイコン     | Lucide React                        |
| 開発・ビルド | Vite、Node.js、npm、mise            |
| 検証         | Vitest、Oxlint、Oxfmt               |

## 確認方法

`mise.toml` に従って Node.js と npm を用意し、同じ環境で以下を実行します。

```sh
npm ci
npm run dev
```

Vite が表示する URL を、WebGPU 対応ブラウザで開きます。localhost または HTTPS を使用してください。読み込み後に地形の入場演出が始まります。ドラッグで視点を回し、マーカーをクリックまたはタップするとフォーカスできます。

```sh
npm run lint
npm test
npm run build
```

本番ビルドには型チェックも含まれます。対象ファイルの書式は `npm run fmt:check -- <ファイルパス>` で確認できます。
