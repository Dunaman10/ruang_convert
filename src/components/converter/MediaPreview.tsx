"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type RefObject } from "react";
import type { Cue } from "@/lib/subtitle/types";
import { toVtt } from "@/lib/subtitle/vtt";

type Props = {
  file: File | null;
  cues: Cue[];
  language: string;
  activeText: string;
  mediaRef: RefObject<HTMLMediaElement | null>;
  onTime(time: number): void;
};

function useObjectUrl(blob: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs must be created and revoked in an effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return blob ? url : "";
}

export function MediaPreview({ file, cues, language, activeText, mediaRef, onTime }: Props) {
  const t = useTranslations("preview");
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const vtt = useMemo(() => new Blob([toVtt(cues)], { type: "text/vtt" }), [cues]);
  const src = useObjectUrl(file);
  const track = useObjectUrl(vtt);

  if (!file) return <p className="text-sm text-muted-foreground">{t("noMedia")}</p>;
  if (failedFile === file) return <p className="text-sm text-muted-foreground">{t("unplayable")}</p>;
  if (!src) return null;

  const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(file.name);
  const Media = isVideo ? "video" : "audio";

  return (
    <section aria-label={t("title")} className="space-y-2">
      <Media
        ref={mediaRef as RefObject<HTMLVideoElement>}
        src={src}
        controls
        playsInline
        className="w-full rounded-lg"
        onTimeUpdate={(event) => onTime(event.currentTarget.currentTime)}
        onError={() => setFailedFile(file)}
      >
        {track && (
          <track
            key={track}
            kind="subtitles"
            src={track}
            srcLang={language}
            default
            onLoad={(event) => {
              event.currentTarget.track.mode = "showing";
            }}
          />
        )}
      </Media>
      {/* <audio> has nowhere to draw its track, so show the current cue below it. */}
      {!isVideo && (
        <p className="min-h-14 rounded-lg bg-muted p-2 text-center whitespace-pre-line">{activeText}</p>
      )}
    </section>
  );
}
