# ANIMALS Official Website

ANIMALSの公式特設サイトです。静的な HTML、CSS、JavaScript で構成しています。

## ローカルで確認する

リポジトリのルートで以下を実行し、ブラウザーで `http://localhost:3000/` を開きます。

```sh
python3 -m http.server 3000
```

初回は **SOUND ON** です。ヘッダーのボタンでオン・オフを切り替えられ、設定はブラウザーに保存されます。音量は端末本体で調整してください。鳴き声はアーティストの操作で再生されます。

## コンテンツを更新する

- `content.js` の `artists` に正式名 `name` とプロフィール `bio` を更新できます。各シンボルのテーマ色は `color` で調整できます。
- `events` と `news` に `{ title, date, description, url }` を追加します。日付は `YYYY-MM-DD`、外部リンクは HTTPS URL を使用します。URL は省略できます。
- 画像を `assets/` に配置し、`gallery` に `{ src, alt, caption }` を追加します。初期ギャラリーにはサイトのキービジュアルを掲載しています。
- `links` に正式な外部サイトやSNSの `{ title, url }` を追加します。アイコンリングとプレイグラウンドの URL は確定後に入力します。
- サイトの説明文、共有画像、canonical URL は `index.html` で管理します。共有画像の URL は絶対 URL を使います。

GitHub Pages 用の入口はルートの `index.html` です。依存関係のインストールやビルドは不要です。

鳴き声の採用状況、出典、ライセンスは [音源台帳](assets/sounds/README.md) を参照してください。

公式ロゴは提供PNGの透明な外側余白を除き、`assets/official-logo.png` に収録しています。アーティスト画像は提供PNGの正方形全体を縮小し、`assets/artists/` にWebPで保存しています。表示する画像は `content.js` の `artists` に設定しています。

## GitHub Pagesのキャッシュ対策

`python3 scripts/build_pages.py _site` で公開用ファイルを生成できます。出力先には新規または空のディレクトリを指定してください。CSS、JS、画像、WAVは内容のSHA-256をファイル名に含めます。依存先のURLを書き換えた後で参照元もハッシュ化するため、更新の影響を受けるファイルだけURLが変わります。

PRではビルドと検証を実行します。公開元の切り替え後は、`feat/initial-official-website` へのpushでビルド・検証・公開を実行します。公開元がブランチ方式の間は、ワークフローからの公開をスキップします。既存のブランチ方式による公開は、その設定に従います。

### 初回公開

1. **Settings → Environments → github-pages → Deployment branches and tags** で、ブランチを制限している場合は `feat/initial-official-website` のデプロイを許可します。環境に承認者が設定されている場合は、公開ジョブが承認を待ちます。
2. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。
3. **Actions → Build and deploy hashed Pages assets** で、公開ブランチの最新コミットに対応するpush実行を開き、**Re-run all jobs** を選択します。新しいpushでも公開できます。
4. デプロイの完了後に [公式サイト](https://animals-official-website.github.io/) を開き、CSS・JS・画像・WAVのURLにハッシュが付いていることを確認します。

`workflow_dispatch` も受け付けます。GitHubが **Run workflow** を表示するには、同じワークフローファイルが既定ブランチ上に存在する必要があります。手動起動できる場合は `feat/initial-official-website` を選択してください。公開ブランチだけにワークフローがある間は、対象push実行の再実行が手動公開手段です。

入口の `index.html` は同じURLで配信されます。ブラウザーやCDNが新しいHTMLを取得すると、更新されたファイルは新しいURLで読み込まれます。HTMLの再検証時期はGitHub Pagesの配信設定に従います。
