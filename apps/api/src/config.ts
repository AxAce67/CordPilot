export interface Config {
  publicUrl: string;
  discordClientId: string;
  discordClientSecret: string;
  encryptionKey: Buffer;
}

export function loadConfig(env = process.env): Config {
  const required = (name: string) => {
    const v = env[name];
    if (!v) throw new Error(`${name} が設定されていません`);
    return v;
  };
  const encryptionKey = Buffer.from(required("TOKEN_ENCRYPTION_KEY"), "base64");
  if (encryptionKey.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY は32バイトをbase64にしたものにしてください");
  return {
    publicUrl: (env.PUBLIC_URL ?? "http://localhost:4310").replace(/\/+$/, ""),
    discordClientId: required("DISCORD_CLIENT_ID"),
    discordClientSecret: required("DISCORD_CLIENT_SECRET"),
    encryptionKey,
  };
}
