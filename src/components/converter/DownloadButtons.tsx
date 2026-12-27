"use client";

import { Check, Copy, Download, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { toSrt, toTxt } from "@/lib/subtitle/srt";
import { toVtt } from "@/lib/subtitle/vtt";

const FORMATS = { srt: toSrt, vtt: toVtt, txt: toTxt };

function save(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DownloadButtons() {
  const t = useTranslations("download");
  const { cues, fileName, reset } = useStore();
  const [copied, setCopied] = useState(false);
  const base = fileName.replace(/\.[^.]+$/, "") || "subtitle";

  return (
    <div className="flex flex-wrap gap-2">
      {(["srt", "vtt", "txt"] as const).map((format) => (
        <Button
          key={format}
          variant={format === "srt" ? "default" : "outline"}
          onClick={() => save(`${base}.${format}`, FORMATS[format](cues))}
        >
          <Download /> {t(format)}
        </Button>
      ))}
      <Button
        variant="outline"
        onClick={() =>
          void navigator.clipboard.writeText(toTxt(cues)).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          })
        }
      >
        {copied ? <Check /> : <Copy />} {t(copied ? "copied" : "copy")}
      </Button>
      <Button variant="ghost" className="ml-auto" onClick={reset}>
        <RotateCcw /> {t("reset")}
      </Button>
    </div>
  );
}
