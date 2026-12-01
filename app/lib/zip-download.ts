import "server-only";
import JSZip from "jszip";
import type { ZipFileEntry } from "./drive";
import { readFileBytes } from "./storage";

function sanitizeSegment(value: string) {
  return value
    .replace(/[<>:"|?*\u0000-\u001f]/g, "_")
    .replace(/[\\/]+/g, "_")
    .replace(/^\.+/, "_")
    .trim() || "file";
}

/** Turns "Drive / A / B" + "report.pdf" into a ZIP path, optionally under an owner folder. */
export function zipEntryPath(folder: string, name: string, ownerFolder?: string) {
  const parts =
    folder === "Drive"
      ? []
      : folder
          .split(" / ")
          .map((part) => sanitizeSegment(part))
          .filter(Boolean);
  parts.push(sanitizeSegment(name));
  if (ownerFolder) parts.unshift(sanitizeSegment(ownerFolder));
  return parts.join("/");
}

function uniquePath(used: Map<string, number>, path: string) {
  const count = used.get(path) ?? 0;
  used.set(path, count + 1);
  if (count === 0) return path;
  const slash = path.lastIndexOf("/");
  const dir = slash === -1 ? "" : path.slice(0, slash + 1);
  const base = slash === -1 ? path : path.slice(slash + 1);
  const dot = base.lastIndexOf(".");
  if (dot > 0) {
    return `${dir}${base.slice(0, dot)} (${count})${base.slice(dot)}`;
  }
  return `${dir}${base} (${count})`;
}

function folderZipPath(folder: string, ownerFolder?: string) {
  const parts =
    folder === "Drive"
      ? []
      : folder
          .split(" / ")
          .map((part) => sanitizeSegment(part))
          .filter(Boolean);
  if (ownerFolder) parts.unshift(sanitizeSegment(ownerFolder));
  return parts.join("/");
}

/** Builds a ZIP of drive files (and empty folders). Missing S3 objects are skipped. */
export async function buildFilesZip(
  files: ZipFileEntry[],
  ownerNames?: Map<string, string>,
  folderPaths: string[] = [],
): Promise<{ bytes: Uint8Array; included: number; skipped: number }> {
  const zip = new JSZip();
  const used = new Map<string, number>();
  const multiOwner = new Set(files.map((file) => file.ownerId)).size > 1;
  let included = 0;
  let skipped = 0;

  for (const folder of folderPaths) {
    const path = folderZipPath(folder);
    if (path) zip.folder(path);
  }

  for (const file of files) {
    try {
      const bytes = await readFileBytes(file.storageKey);
      const ownerFolder = multiOwner
        ? ownerNames?.get(file.ownerId) || file.ownerId
        : undefined;
      const path = uniquePath(used, zipEntryPath(file.folder, file.name, ownerFolder));
      zip.file(path, bytes);
      included += 1;
    } catch (error) {
      console.error("ZIP skip failed for", file.id, error);
      skipped += 1;
    }
  }

  if (included === 0 && folderPaths.length === 0) {
    throw new Error(skipped > 0 ? "None of the selected files could be read." : "No files to download.");
  }

  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  return { bytes, included, skipped };
}
