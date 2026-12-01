import { getCurrentUser } from "@/app/lib/dal";
import { listZipDownloadContents } from "@/app/lib/drive";
import { listUsers } from "@/app/lib/users";
import { buildFilesZip } from "@/app/lib/zip-download";

export const maxDuration = 300;

type ZipRequest = {
  ids?: unknown;
  folderIds?: unknown;
  ownerId?: unknown;
  all?: unknown;
};

function asStringIds(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string" && id.length > 0);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not signed in." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as ZipRequest;
  const ids = asStringIds(body.ids);
  const folderIds = asStringIds(body.folderIds);
  const ownerId = typeof body.ownerId === "string" && body.ownerId ? body.ownerId : null;
  const all = body.all === true;

  if (ids.length === 0 && folderIds.length === 0 && !ownerId && !all) {
    return Response.json({ error: "Select at least one file or folder to download." }, { status: 400 });
  }
  if (all && user.role !== "admin") {
    return Response.json({ error: "Only admins can download every file." }, { status: 403 });
  }
  if (ownerId && user.role !== "admin" && ownerId !== user.id) {
    return Response.json({ error: "You can only download your own files." }, { status: 403 });
  }

  const contents = await listZipDownloadContents(
    ids.length > 0 || folderIds.length > 0
      ? {
          ids,
          folderIds,
          ownerId: user.role === "admin" ? undefined : user.id,
        }
      : { ownerId: all ? null : ownerId ?? (user.role === "admin" ? null : user.id) },
  );

  if (contents.files.length === 0 && contents.folderPaths.length === 0) {
    return Response.json({ error: "No files found to download." }, { status: 404 });
  }

  const ownerNames =
    user.role === "admin"
      ? new Map((await listUsers()).map((account) => [account.id, account.name]))
      : undefined;

  try {
    const { bytes, included, skipped } = await buildFilesZip(
      contents.files,
      ownerNames,
      contents.folderPaths,
    );
    const stamp = new Date().toISOString().slice(0, 10);
    const label = all
      ? `intellect-juris-all-files-${stamp}.zip`
      : folderIds.length > 0 && ids.length === 0
        ? `intellect-juris-folders-${stamp}.zip`
        : ownerId
          ? `intellect-juris-${ownerId.slice(0, 8)}-${stamp}.zip`
          : `intellect-juris-files-${stamp}.zip`;
    const encoded = encodeURIComponent(label);

    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename*=UTF-8''${encoded}`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Files-Included": String(included),
        "X-Files-Skipped": String(skipped),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Couldn't build the ZIP file.";
    return Response.json({ error: message }, { status: 500 });
  }
}
