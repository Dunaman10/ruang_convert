"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useStore } from "@/lib/store";
import { DownloadButtons } from "./DownloadButtons";
import { Dropzone } from "./Dropzone";
import { MediaPreview } from "./MediaPreview";
import { OptionsPanel } from "./OptionsPanel";
import { ProgressPanel } from "./ProgressPanel";
import { SubtitleEditor } from "./SubtitleEditor";

export function Converter() {
  const t = useTranslations();
  const { stage, error, errorDetail, file, cues, language, init } = useStore();
  const mediaRef = useRef<HTMLMediaElement>(null);
  const [time, setTime] = useState(0);
  const activeIndex = cues.findIndex((cue) => time >= cue.start && time < cue.end);

  useEffect(() => {
    void init();
  }, [init]);

  const seek = useCallback((seconds: number) => {
    setTime(seconds);
    if (mediaRef.current) mediaRef.current.currentTime = seconds;
  }, []);

  return (
    <div className="space-y-4">
      <Dropzone />
      <OptionsPanel />
      <ProgressPanel />
      {stage === "cancelled" && (
        <Alert>
          <AlertDescription>{t("progress.cancelled")}</AlertDescription>
        </Alert>
      )}
      {stage === "error" && error && (
        <Alert variant="destructive">
          <AlertTitle>{t("errors.title")}</AlertTitle>
          <AlertDescription>
            {t(`errors.${error}`)}
            {errorDetail && <span className="block text-xs break-all opacity-70">{errorDetail}</span>}
          </AlertDescription>
        </Alert>
      )}
      {stage === "done" && (
        <>
          <DownloadButtons />
          <MediaPreview
            file={file}
            cues={cues}
            language={language}
            activeText={cues[activeIndex]?.text ?? ""}
            mediaRef={mediaRef}
            onTime={setTime}
          />
          <SubtitleEditor activeIndex={activeIndex} onSeek={seek} />
        </>
      )}
    </div>
  );
}
