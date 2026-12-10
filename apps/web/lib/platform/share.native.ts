import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

// Native share of the emergency card (#190). The file lives in the app cache only for the share, then it is deleted.

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // Chunked: spreading the whole array into fromCharCode would overflow the call stack for a large card.
  const CHUNK = 32 * 1024;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

export async function shareNativeFile(blob: Blob, kind: "image" | "pdf", title?: string): Promise<"shared" | "cancelled"> {
  const path = kind === "pdf" ? "sva-card.pdf" : "sva-card.png";
  const { uri } = await Filesystem.writeFile({
    path,
    data: await toBase64(blob),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ title, files: [uri] });
    return "shared";
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/cancel/i.test(message)) return "cancelled";
    throw e;
  } finally {
    await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined);
  }
}
