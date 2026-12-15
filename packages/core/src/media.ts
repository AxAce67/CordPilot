import { t } from "./i18n";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";

type MediaFormat = "png" | "jpeg" | "gif" | "webp" | "mp3" | "ogg";

const MIME: Record<MediaFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
};

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  blocked.addSubnet(net, prefix, "ipv6");

export function isPublicAddress(ip: string): boolean {
  // BlockList would apply an IPv4-mapped rule to every IPv4 address, so mapped addresses are unwrapped instead.
  const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPublicAddress(mapped[1]!);
  if (/^::ffff:/i.test(ip)) return false;
  const family = isIP(ip);
  if (family === 0) return false;
  return !blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

function detectFormat(bytes: Buffer): MediaFormat | undefined {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.subarray(0, 4).toString("latin1") === "GIF8") return "gif";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP")
    return "webp";
  if (bytes.subarray(0, 4).toString("latin1") === "OggS") return "ogg";
  if (bytes.subarray(0, 3).toString("latin1") === "ID3" || (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0))
    return "mp3";
  return undefined;
}

export function checkMediaUrl(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return t("Only https URLs can be used");
    if (u.username || u.password) return t("URLs can't contain credentials");
    if (isIP(u.hostname.replace(/^\[|\]$/g, "")) && !isPublicAddress(u.hostname.replace(/^\[|\]$/g, "")))
      return t("URLs can't point to a private network");
    return undefined;
  } catch {
    return t("The URL is not valid");
  }
}

// Every resolved address is checked at connect time, so DNS rebinding cannot redirect the request inward.
const safeLookup: typeof dnsLookup = ((hostname: string, options: object, callback: (...args: unknown[]) => void) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses: LookupAddress[]) => {
    if (err) return callback(err);
    const bad = addresses.find((a) => !isPublicAddress(a.address));
    if (bad)
      return callback(new Error(t("Can't connect to a private network address ({address})", { address: bad.address })));
    const wantAll = (options as { all?: boolean }).all;
    return wantAll ? callback(null, addresses) : callback(null, addresses[0]!.address, addresses[0]!.family);
  });
}) as typeof dnsLookup;

interface FetchedMedia {
  data: Buffer;
  format: MediaFormat;
  dataUri: string;
}

export async function fetchMedia(
  url: string,
  opts: { maxBytes: number; formats: readonly MediaFormat[]; timeoutMs?: number },
  redirects = 3,
): Promise<FetchedMedia> {
  const problem = checkMediaUrl(url);
  if (problem) throw new Error(problem);
  const { status, location, body } = await new Promise<{ status: number; location?: string; body?: Buffer }>(
    (resolve, reject) => {
      const req = request(
        url,
        { lookup: safeLookup, timeout: opts.timeoutMs ?? 10_000, headers: { "User-Agent": "CordPilot" } },
        (res) => {
          const status = res.statusCode ?? 0;
          if (status >= 300 && status < 400) {
            res.resume();
            return resolve({ status, location: res.headers.location });
          }
          if (status !== 200) {
            res.resume();
            return reject(new Error(t("Could not get the file (HTTP {status})", { status })));
          }
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > opts.maxBytes) {
              req.destroy(
                new Error(t("The file is too large (limit {limit} KB)", { limit: Math.floor(opts.maxBytes / 1024) })),
              );
              return;
            }
            chunks.push(chunk);
          });
          res.on("end", () => resolve({ status, body: Buffer.concat(chunks) }));
          res.on("error", reject);
        },
      );
      req.on("timeout", () => req.destroy(new Error(t("Getting the file timed out"))));
      req.on("error", reject);
      req.end();
    },
  );

  if (location !== undefined || (status >= 300 && status < 400)) {
    if (!location || redirects === 0) throw new Error(t("The URL redirects too many times"));
    return fetchMedia(new URL(location, url).toString(), opts, redirects - 1);
  }
  const data = body!;
  const format = detectFormat(data);
  if (!format || !opts.formats.includes(format))
    throw new Error(t("This file type is not supported ({formats})", { formats: opts.formats.join(", ") }));
  return { data, format, dataUri: `data:${MIME[format]};base64,${data.toString("base64")}` };
}
