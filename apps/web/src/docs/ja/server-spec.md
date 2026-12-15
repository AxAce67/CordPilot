# ServerSpec

サーバー構成を表すJSONです。`get_server_structure` が返し、`plan_server_changes` が受け取ります。ふだんはAIが書くので、覚える必要はありません。うまくいかないときや、細かく指示したいときの参考にしてください。

## 例 {#example}

```json title="ServerSpec"
{
  "roles": [
    { "name": "スタッフ", "color": "#2f5bd3", "hoist": true, "permissions": ["ManageMessages", "ModerateMembers"] },
    { "name": "メンバー" }
  ],
  "categories": [
    {
      "name": "サポート",
      "channels": [
        { "name": "お問い合わせ", "type": "text", "topic": "困ったことはここへ" },
        {
          "name": "対応ログ",
          "type": "text",
          "overwrites": [
            { "target": "@everyone", "deny": ["ViewChannel"] },
            { "target": "スタッフ", "allow": ["ViewChannel"] }
          ]
        }
      ]
    }
  ]
}
```

## 項目 {#keys}

| キー | 内容 |
|---|---|
| `guild` | サーバー全体の設定 |
| `roles` | ロール。書いた順（上から）がロールの順番になる |
| `categories` | カテゴリと、その中の `channels` |
| `channels` | カテゴリに入っていないチャンネル |
| `emojis` / `stickers` / `soundboard` | 絵文字、スタンプ、サウンド |
| `automod` | AutoModのルール。IDか名前で照合 |
| `welcomeScreen` / `onboarding` | ウェルカム画面とオンボーディング（コミュニティサーバーのみ、全体を置き換え） |
| `delete` | 削除するロール・チャンネル・絵文字などの名前かID |

権限の名前は `ViewChannel`、`SendMessages`、`ManageRoles` のようなDiscordの権限名です。

## 照合のルール {#matching}

- `id` を書くと、そのIDのものに照合します。`name` が違えば名前を変えます
- `id` がない場合、ロールは名前で、チャンネルは「名前・種類・カテゴリ」で照合します
- 候補が複数あるときは推測せず、エラーにします
- `get_server_structure` の出力にはIDが入っているので、同じ名前のチャンネルがあっても区別できます

## 並び順 {#order}

**書いた順番が並び順になります**。並び替わるのは書いたもの同士だけで、書いていないものの位置は変わりません。

## 権限上書き {#overwrites}

- チャンネルに `overwrites` を書くと、ロール向けの上書きをすべて置き換えます
- メンバー個別の上書き（`member:<ユーザーID>`）は、書いたものだけが変わります。allowとdenyを空にすると削除します
- `syncPermissions: true` でカテゴリと同期します

## 削除 {#delete}

削除は `delete` に明記したものだけです。Specに書かなかったものが消えることはありません。

## 事前の検査 {#validation}

次の変更は、変更案の段階でエラーになります。

- 自分やBotより上位のロールの操作
- 自分が持っていない権限の付与
- 上位のメンバーへの操作
- Discordの条件に合わない設定（ウェルカム画面やオンボーディングの条件など）

## 画像と音声 {#media}

アイコン、絵文字、スタンプ、サウンドはURLで指定し、サーバー側で取得します。httpsだけで、内部ネットワーク宛て、大きすぎるファイル、形式が合わないファイルは拒否します。
