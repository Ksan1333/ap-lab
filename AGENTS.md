# AGENTS.md — 応用情報 実験室（ap-lab）

<!-- 共通ルール（消さない） -->
> **共通ルール：** 作業の前に、Ksan1333 の全プロジェクト共通のルール（非公開リポジトリ `Ksan1333/AgentRules` の `AGENTS.md`）を読み、それに従うこと。この PC では `%USERPROFILE%\Documents\Claude\AgentRules\AGENTS.md`、ない環境では `gh api repos/Ksan1333/AgentRules/contents/AGENTS.md -H "Accept: application/vnd.github.raw"` で読める。特に、GitHub Actions は使わない（ワークフローを作らない・動かさない。テストとビルドはこの PC で行う）。Release（`gh release create`）はユーザーが実行し、エージェントは実行しない。このファイルには、このプロジェクトだけの決まりを書く。

## このプロジェクトだけの決まり

- 公開のリポジトリで、GitHub Pages が main の `/`（ルート）をそのまま配る（ビルドなしの静的サイト。`.nojekyll` で Jekyll の変換もしない）。push から 1〜2 分で `https://ksan1333.github.io/ap-lab/` が変わる。変わったかは `gh api repos/Ksan1333/ap-lab/pages/builds/latest` の `commit` で確かめる。
- Actions は Pages の配置のためだけに有効にしてある（共通ルールの例外。2026-11-29 ユーザー決定）。ワークフローのファイル（`.github/workflows`）は置かない。
- 誰でも見られるので、秘密や実際のデータ（個人の記録など）を置かない。回答の記録はそのブラウザーの localStorage にだけ残し、サーバーには送らない。
- オリジナル問題の ID（`data/q-*.js` の `add('c10-12', …)` の最初の引数）は記録に使うので、一度公開したら変えない・使い回さない。
- 過去問は IPA が公表している問題冊子・解答例を使い、各問に出典（年度・期・試験区分・時間区分・問番号）を出す。問題画像は余白の除去・縮小・濃淡の調整だけにして、内容は改変しない。正解表は解答例 PDF から転記し、2 回読み取って一致を確かめる（README の「出典と注意」）。
- オリジナル問題・過去問の解説・分野の分類は、このサイトが作ったもので、IPA の解説・公式な分類ではないと分かる書き方を保つ。
- 図の IP アドレス・MAC アドレス・ドメイン名は、説明用の範囲（RFC 5737・RFC 1918・RFC 7042・RFC 2606）だけを使う。
- 画面を変えたら、PC の幅（1280px）とスマホの幅（390px）で headless のブラウザーで描いて確かめてから push する（ウィンドウは出さない）。
- KsanHub の一覧（`Ksan1333/scoop-bucket` の `catalog.json` の `ap-lab`）に載っている。実験室の数・問題の数・できることを変えたら、`catalog.json` の `tagline`・`features`・`details` も直し、KsanHubWeb に写す（scoop-bucket の README の手順）。
