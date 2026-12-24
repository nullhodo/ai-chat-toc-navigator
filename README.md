# AI Chat Customizer

AIチャットサイトに目次などの機能を足すChrome拡張機能。

## 1. 概要

| 機能 | 対象サイト | 内容 |
| --- | --- | --- |
| 目次とセクション移動 | ChatGPT、Gemini、Claude | 画面右端のツールバーから目次を開き、質問ごとに前後へ移動する |
| チャット名をタブに表示 | Gemini | 開いているチャットの名前をブラウザのタブタイトルにする |
| 太字を赤文字にする | Gemini | ページ内の太字を赤色で表示する |

ツールバーのアイコンから開くポップアップで、機能ごとにON/OFFできる。変更は開いているページにもすぐ反映される。

## 2. 仕組み

- プラットフォーム: Chrome Extension (Manifest V3)
- 言語: JavaScript、CSS (外部ライブラリ不使用)
- 権限: `storage` (ON/OFFの設定を保存するため)
- メッセージの検出:
  - ChatGPT (`https://chatgpt.com/*`): `<article>` および `[data-testid^="conversation-turn-"]`
  - Gemini (`https://gemini.google.com/*`): `<user-query>` および `<model-response>`
  - Claude (`https://claude.ai/*`): `[data-testid="user-message"]`, `.font-claude-message`, `[data-testid="chat-message"]`

## 3. 構造

```text
ai-chat-toc-navigator/
├── README.md
├── manifest.json
├── content/
│   ├── settings.js   - 設定の初期値、読み込み、保存、変更の検知
│   ├── toc.js        - 目次とセクション移動
│   ├── tab-title.js  - チャット名をタブに表示
│   ├── emphasis.css  - 太字の赤文字化
│   └── main.js       - 設定に応じて各機能を起動・停止
├── popup/            - ON/OFFを切り替えるポップアップ
└── icons/            - 拡張機能のアイコン
```

## 4. インストール手順

| 手順 | 操作内容 |
| --- | --- |
| 1 | Chromeで `chrome://extensions` を開く |
| 2 | 画面右上の「デベロッパーモード」を有効化する |
| 3 | 「パッケージ化されていない拡張機能を読み込む」をクリックし、本ディレクトリを選択する |
| 4 | 対応サイトを開き、画面右側にツールバーが表示されることを確認する |

「Gemini Chat Tab Title」と「Gemini Emphasis Style Changer」の機能を含むため、これらを使っている場合は無効にする。

## 5. 操作方法

| 操作 | ショートカット | 説明 |
| --- | --- | --- |
| 前のセクションへ | `Alt + ↑` | 直前のユーザー質問 (user[n-1]) へスクロール |
| 次のセクションへ | `Alt + ↓` | 次のユーザー質問 (user[n+1]) へスクロール |
| 目次の開閉 | - | ツールバーの目次アイコンをクリック |
| 目次を閉じる | `Esc` | 目次パネルを開いている状態で押下 (外側クリックでも可) |
