"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { isBusy, useStore, type Stage } from "@/lib/store";

const STEPS: Stage[] = ["loading_model", "decoding", "transcribing"];

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function ProgressPanel() {
  const t = useTranslations("progress");
  const { stage, download, progress, eta, cancel } = useStore();
  if (!isBusy(stage)) return null;

  const percent =
    stage === "loading_model" && download.total
      ? (download.loaded / download.total) * 100
      : stage === "transcribing"
        ? progress * 100
        : null; // indeterminate

  return (
    <Card>
      <CardContent className="space-y-3" aria-live="polite">
        <ol className="flex flex-wrap gap-4 text-sm">
          {STEPS.map((step, i) => (
            <li
              key={step}
              aria-current={step === stage ? "step" : undefined}
              className="text-muted-foreground aria-[current=step]:font-semibold aria-[current=step]:text-foreground"
            >
              {i + 1}. {t(step)}
            </li>
          ))}
        </ol>
        <Progress value={percent} aria-label={t(stage as "decoding")} />
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            {stage === "loading_model" &&
              download.total > 0 &&
              t("downloaded", {
                loaded: Math.round(download.loaded / 1e6),
                total: Math.round(download.total / 1e6),
              })}
            {stage === "transcribing" && `${Math.round(progress * 100)}%`}
            {stage === "transcribing" && eta !== null && ` · ${t("eta", { time: clock(eta) })}`}
          </span>
          <Button variant="outline" onClick={cancel}>
            {t("cancel")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t("keepOpen")}</p>
      </CardContent>
    </Card>
  );
}
