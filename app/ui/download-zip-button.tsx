"use client";

import { useState, type ReactNode } from "react";
import { DownloadIcon } from "@/app/dashboard/ui/icons";

export type ZipDownloadBody = {
  ids?: string[];
  folderIds?: string[];
  ownerId?: string;
  all?: boolean;
};

export async function downloadFilesZip(body: ZipDownloadBody) {
  const response = await fetch("/api/files/zip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error || "Couldn't download the ZIP file.");
  }

  const blob = await response.blob();
  const header = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*=UTF-8''([^;]+)|filename="?([^"]+)"?/i.exec(header);
  const filename = decodeURIComponent(match?.[1] || match?.[2] || "files.zip");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);

  const included = Number(response.headers.get("X-Files-Included") || 0);
  const skipped = Number(response.headers.get("X-Files-Skipped") || 0);
  return { included, skipped };
}

export function DownloadZipButton({
  body,
  label,
  pendingLabel = "Preparing ZIP...",
  disabled,
  className,
  children,
  onError,
  onDone,
}: {
  body: ZipDownloadBody;
  label: string;
  pendingLabel?: string;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  onError?: (message: string) => void;
  onDone?: (result: { included: number; skipped: number }) => void;
}) {
  const [pending, setPending] = useState(false);

  async function start() {
    if (pending || disabled) return;
    setPending(true);
    try {
      const result = await downloadFilesZip(body);
      onDone?.(result);
    } catch (error) {
      onError?.(error instanceof Error ? error.message : "Couldn't download the ZIP file.");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void start()}
      disabled={pending || disabled}
      className={
        className ??
        "inline-flex h-9 items-center gap-2 rounded-full border border-sand bg-white px-4 text-sm font-medium text-ink transition hover:border-gold hover:bg-sand disabled:cursor-not-allowed disabled:opacity-60"
      }
    >
      {children ?? <DownloadIcon className="h-4 w-4" />}
      {pending ? pendingLabel : label}
    </button>
  );
}
