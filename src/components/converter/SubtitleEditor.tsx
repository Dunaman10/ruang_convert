"use client";

import { Merge, Play, Split, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import type { EditableCue } from "@/lib/subtitle/edit";
import { fmt, parseTime } from "@/lib/subtitle/srt";

function TimeInput({ value, label, onCommit }: { value: number; label: string; onCommit(seconds: number): boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      aria-label={label}
      className="w-32 font-mono"
      value={draft ?? fmt(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        const seconds = draft === null ? null : parseTime(draft);
        if (seconds !== null) onCommit(seconds);
        setDraft(null); // shows the stored value again, which undoes invalid input
      }}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

type RowProps = {
  cue: EditableCue;
  index: number;
  isLast: boolean;
  active: boolean;
  onSeek(time: number): void;
};

const Row = memo(function Row({ cue, index, isLast, active, onSeek }: RowProps) {
  const t = useTranslations("editor");
  const { updateCue, mergeCue, splitCue, deleteCue } = useStore.getState();

  return (
    <li
      aria-current={active ? "true" : undefined}
      // content-visibility keeps thousands of cues (3 h of audio) responsive.
      className="space-y-2 rounded-lg border p-3 [contain-intrinsic-size:auto_9rem] [content-visibility:auto] aria-current:border-primary aria-current:bg-muted/50"
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button, input, textarea")) onSeek(cue.start);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" aria-label={t("jump", { n: index + 1 })} onClick={() => onSeek(cue.start)}>
          <Play /> {index + 1}
        </Button>
        <TimeInput
          label={t("start")}
          value={cue.start}
          onCommit={(start) => start < cue.end && (updateCue(cue.id, { start }), true)}
        />
        <span aria-hidden>→</span>
        <TimeInput
          label={t("end")}
          value={cue.end}
          onCommit={(end) => end > cue.start && (updateCue(cue.id, { end }), true)}
        />
        <div className="ml-auto flex gap-1">
          <Button variant="ghost" size="icon-sm" title={t("split")} aria-label={t("split")} onClick={() => splitCue(index)}>
            <Split />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title={t("merge")}
            aria-label={t("merge")}
            disabled={isLast}
            onClick={() => mergeCue(index)}
          >
            <Merge />
          </Button>
          <Button variant="ghost" size="icon-sm" title={t("delete")} aria-label={t("delete")} onClick={() => deleteCue(cue.id)}>
            <Trash2 />
          </Button>
        </div>
      </div>
      <Textarea
        aria-label={t("text")}
        value={cue.text}
        rows={2}
        onChange={(event) => updateCue(cue.id, { text: event.target.value })}
      />
    </li>
  );
});

export function SubtitleEditor({ activeIndex, onSeek }: { activeIndex: number; onSeek(time: number): void }) {
  const t = useTranslations("editor");
  const cues = useStore((state) => state.cues);

  return (
    <section className="space-y-2">
      <h2 className="font-medium">{t("title", { count: cues.length })}</h2>
      <ol className="max-h-[32rem] space-y-2 overflow-y-auto">
        {cues.map((cue, i) => (
          <Row
            key={cue.id}
            cue={cue}
            index={i}
            isLast={i === cues.length - 1}
            active={i === activeIndex}
            onSeek={onSeek}
          />
        ))}
      </ol>
    </section>
  );
}
