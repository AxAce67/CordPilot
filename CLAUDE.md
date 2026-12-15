# CordPilot

## コーディング方針
- コメントは最低限にする。コードを読めばわかることは書かない。残すのは、コードからは読み取れない理由（Discord APIの癖、意図的な回避策など）を説明する1行だけ。JSDocの羅列やセクション区切りのコメントは書かない
- zodの `.describe()` はAIに渡すツールスキーマの一部なので、コメントとは別扱いにする
- 使っていないexport、二重になっているロジック、巨大な関数を残さない

## 確認
- `pnpm test` と `pnpm typecheck` と `pnpm format:check` が通ること（整形は `pnpm format`）
- MCPサーバーはstdoutに何も出力しない（stdoutはMCPの通信路）
