"use client";

import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDropzone } from "react-dropzone";
import { isBusy, useStore } from "@/lib/store";

const ACCEPT = {
  "audio/*": [".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac", ".opus", ".wma"],
  "video/*": [".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"],
};

export function Dropzone() {
  const t = useTranslations("dropzone");
  const { file, stage, setFile } = useStore();
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT,
    multiple: false,
    disabled: isBusy(stage),
    // The size limit is checked in the store, which can show a translated message.
    onDropAccepted: ([accepted]) => setFile(accepted),
  });

  return (
    <div
      {...getRootProps()}
      data-active={isDragActive}
      className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-[active=true]:bg-muted aria-disabled:cursor-default aria-disabled:opacity-50"
      aria-disabled={isBusy(stage)}
    >
      <input {...getInputProps()} />
      <Upload className="size-8 text-muted-foreground" aria-hidden />
      {file ? (
        <>
          <p className="font-medium break-all">
            {t("selected", { name: file.name, size: (file.size / 1e6).toFixed(1) })}
          </p>
          <p className="text-sm text-muted-foreground">{t("change")}</p>
        </>
      ) : (
        <>
          <p className="font-medium">{t("title")}</p>
          <p className="text-sm text-muted-foreground">{t("hint")}</p>
        </>
      )}
    </div>
  );
}
