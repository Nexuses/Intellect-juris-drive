"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRightIcon, DownloadIcon, FolderIcon } from "@/app/dashboard/ui/icons";
import { formatModified, formatSize } from "@/app/lib/file-kind";
import { downloadFilesZip } from "@/app/ui/download-zip-button";

export type FolderCard = {
  id: string;
  name: string;
  href: string;
  files: number;
  folders: number;
  bytes: number;
  updatedAt: string;
};

export function FolderGrid({
  folders,
  emptyLabel,
}: {
  folders: FolderCard[];
  emptyLabel: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string>();

  if (folders.length === 0) {
    return <p className="mt-2 text-sm text-ink/50">{emptyLabel}</p>;
  }

  const allSelected = folders.length > 0 && folders.every((folder) => selected.has(folder.id));

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice((current) => (current === message ? undefined : current)), 3000);
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(folders.map((folder) => folder.id)));
  }

  async function download(folderIds: string[]) {
    if (folderIds.length === 0 || pending) return;
    setPending(true);
    try {
      const result = await downloadFilesZip({ folderIds });
      flash(
        result.skipped > 0
          ? `Downloaded ${result.included} files (${result.skipped} skipped).`
          : result.included === 0
            ? "Downloaded empty folder(s) as ZIP."
            : `Downloaded ${result.included} ${result.included === 1 ? "file" : "files"} as ZIP.`,
      );
    } catch (error) {
      flash(error instanceof Error ? error.message : "Couldn't download the ZIP file.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3">
      <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-2">
        {selected.size > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink">{selected.size} selected</span>
            <button
              type="button"
              onClick={() => void download([...selected])}
              disabled={pending}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-sand bg-white px-4 text-sm font-medium text-ink transition hover:border-gold hover:bg-sand disabled:cursor-not-allowed disabled:opacity-60"
            >
              <DownloadIcon className="h-4 w-4" />
              {pending ? "Preparing ZIP..." : "Download ZIP"}
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="h-9 rounded-full px-3 text-sm font-medium text-ink/70 transition hover:bg-sand"
            >
              Clear
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-sm text-ink/60">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-4 w-4 accent-[#a58b60]"
              />
              Select folders
            </label>
            <button
              type="button"
              onClick={() => void download(folders.map((folder) => folder.id))}
              disabled={pending}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-sand bg-white px-4 text-sm font-medium text-ink transition hover:border-gold hover:bg-sand disabled:cursor-not-allowed disabled:opacity-60"
            >
              <DownloadIcon className="h-4 w-4" />
              {pending ? "Preparing ZIP..." : "Download all folders"}
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="rounded-full bg-ink px-3 py-1 text-xs text-cream">
            {notice}
          </p>
        )}
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {folders.map((node) => {
          const isSelected = selected.has(node.id);
          return (
            <li key={node.id}>
              <div
                className={`group flex items-center gap-3 rounded-xl border bg-white px-4 py-3 transition hover:-translate-y-0.5 hover:border-gold/60 hover:bg-cream ${
                  isSelected ? "border-gold/60 bg-sand/40" : "border-sand"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggle(node.id)}
                  aria-label={`Select ${node.name}`}
                  className="h-4 w-4 shrink-0 accent-[#a58b60]"
                />
                <Link
                  href={node.href}
                  className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <FolderIcon className="h-8 w-8 shrink-0 text-gold" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink group-hover:text-gold">{node.name}</p>
                    <p className="truncate text-xs text-ink/55" suppressHydrationWarning>
                      {node.files} {node.files === 1 ? "file" : "files"}
                      {node.folders > 0
                        ? ` · ${node.folders} ${node.folders === 1 ? "folder" : "folders"}`
                        : ""}{" "}
                      · {formatSize(node.bytes)} · {formatModified(node.updatedAt)}
                    </p>
                  </div>
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-ink/30 transition group-hover:text-gold" />
                </Link>
                <button
                  type="button"
                  aria-label={`Download ${node.name}`}
                  title="Download folder as ZIP"
                  onClick={() => void download([node.id])}
                  disabled={pending}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/45 transition hover:bg-sand hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <DownloadIcon className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
