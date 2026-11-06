# Floating TOC on AI Page

AIチャットサイトで目次表示と前後のセクション移動を行うChrome拡張機能。

## 1. 概要

ChatGPT、Gemini、Claudeのチャットスレッドにおいて、画面右端にフローティングナビゲーションバーを常駐させ、目次 (TOC) の展開とセクション単位 (user[n] ⇄ user[n-1]) の移動を提供する。

### 主な機能

- セクション戻る: 現在閲覧中のセクションから一つ前 (user[n-1]) の質問へスムーズスクロール
- セクション進む: 次 (user[n+1]) の質問へスムーズスクロール
- 目次 (TOC) 表示: スレッド全体の構造と質問テキスト冒頭を展開。現在位置をハイライト表示
- UIの共存: 目次パネルとツールバーが並列して配置され、目次を開いたままセクション移動ボタンを操作可能
- キーボード操作対応: 各種ショートカットキーでマウスを使わずに素早く移動

## 2. 仕組み

- プラットフォーム: Chrome Extension (Manifest V3)
- 言語: JavaScript (Vanilla ES6+)
- スタイル: ピュアCSS (インラインスタイル、外部ライブラリ不使用)
- アイコン: インラインSVG (絵文字不使用)
- 対応サイト:
  - ChatGPT (`https://chatgpt.com/*`): `<article>` および `[data-message-author-role]`
  - Gemini (`https://gemini.google.com/*`): `<user-query>` および `<model-response>`
  - Claude (`https://claude.ai/*`): `[data-testid="user-message"]`, `.font-claude-message`, `[data-testid="chat-message"]`

## 3. 構造

```text
Floating TOC on AI Page/
├── .gitignore
├── README.md
├── content.js        - 各チャットサイトへのUI注入、目次抽出、スクロールナビゲーション処理
├── icon16.png
├── icon48.png
├── icon128.png
└── manifest.json     - Chrome拡張機能マニフェスト (Manifest V3)
```

## 4. インストール手順

| 手順 | 操作内容 |
| --- | --- |
| 1 | Chromeで `chrome://extensions` を開く |
| 2 | 画面右上の「デベロッパーモード」を有効化する |
| 3 | 「パッケージ化されていない拡張機能を読み込む」をクリックし、本ディレクトリを選択する |
| 4 | 対応サイトを開き、画面右側にナビゲーションバーが表示されることを確認する |

## 5. 操作方法

| 操作 | ショートカット | 説明 |
| --- | --- | --- |
| 前のセクションへ | `Alt + ↑` | 直前のユーザー質問 (user[n-1]) へスクロール |
| 次のセクションへ | `Alt + ↓` | 次のユーザー質問 (user[n+1]) へスクロール |
| 目次の開閉 | - | ツールバーの目次アイコンをクリック |
| 目次を閉じる | `Esc` | 目次パネルを開いている状態で押下 (外側クリックでも可) |
