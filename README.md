# ANIMALS Official Website

ANIMALSの公式特設サイトです。静的な HTML、CSS、JavaScript で構成しています。

## ローカルで確認する

リポジトリのルートで以下を実行し、ブラウザーで `http://localhost:3000/` を開きます。

```sh
python3 -m http.server 3000
```

初回の鳴き声再生はオフです。ヘッダーの **FX** からオンに切り替え、**FX LEVEL** で音量を調整できます。設定はブラウザーに保存されます。

## コンテンツを更新する

- `content.js` の `artists` に正式名 `name` とプロフィール `bio` を更新できます。各シンボルのテーマ色は `color` で調整できます。
- `events` と `news` に `{ title, date, description, url }` を追加します。日付は `YYYY-MM-DD`、外部リンクは HTTPS URL を使用します。URL は省略できます。
- 画像を `assets/` に配置し、`gallery` に `{ src, alt, caption }` を追加します。初期ギャラリーにはサイトのキービジュアルを掲載しています。
- `links` に正式な外部サイトやSNSの `{ title, url }` を追加します。アイコンリングとプレイグラウンドの URL は確定後に入力します。
- サイトの説明文、共有画像、canonical URL は `index.html` で管理します。共有画像の URL は絶対 URL を使います。

GitHub Pages 用の入口はルートの `index.html` です。依存関係のインストールやビルドは不要です。

鳴き声の採用状況、出典、ライセンスは [音源台帳](assets/sounds/README.md) を参照してください。

公式ロゴは提供PNGの透明な外側余白を除き、`assets/official-logo.png` に収録しています。アーティスト画像は提供PNGの正方形全体を縮小し、`assets/artists/` にWebPで保存しています。表示する画像は `content.js` の `artists` に設定しています。
