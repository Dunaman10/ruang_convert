"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { AUDIO_LANGUAGES, isModeAvailable, modelSizeMb, recommendMode, type Mode } from "@/lib/device";
import { isBusy, useStore } from "@/lib/store";

const MODES: Mode[] = ["fast", "balanced", "accurate"];

export function OptionsPanel() {
  const t = useTranslations("options");
  const locale = useLocale();
  const languageNames = new Intl.DisplayNames([locale], { type: "language" });
  const { file, stage, device, mode, language, maxChars, setOptions, start } = useStore();
  const busy = isBusy(stage);

  return (
    <Card>
      <CardContent className="space-y-4">
        <fieldset disabled={busy} className="space-y-2">
          <legend className="pb-2 text-sm font-medium">{t("mode")}</legend>
          {MODES.map((value) => {
            const available = !device || isModeAvailable(value, device);
            return (
              <label
                key={value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-muted/50 has-disabled:cursor-default has-disabled:opacity-50"
              >
                <input
                  type="radio"
                  name="mode"
                  className="mt-1 accent-primary"
                  checked={mode === value}
                  disabled={!available}
                  onChange={() => setOptions({ mode: value })}
                />
                <span>
                  <span className="block text-sm font-medium">
                    {t(`modes.${value}`)}
                    {device && recommendMode(device) === value && ` · ${t("recommended")}`}
                  </span>
                  {device && (
                    <span className="block text-xs text-muted-foreground">
                      {available ? t("size", { mb: modelSizeMb(value, device) }) : t("needsWebgpu")}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        {device?.device === "wasm" && <p className="text-sm text-muted-foreground">{t("noWebgpu")}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="language">{t("language")}</Label>
            <NativeSelect
              id="language"
              className="w-full"
              value={language}
              disabled={busy}
              onChange={(event) => setOptions({ language: event.target.value })}
            >
              {AUDIO_LANGUAGES.map((code) => (
                <NativeSelectOption key={code} value={code}>
                  {languageNames.of(code)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{t("languageHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="max-chars">{t("maxChars")}</Label>
            <Input
              id="max-chars"
              type="number"
              min={20}
              max={80}
              value={maxChars || ""}
              disabled={busy}
              onChange={(event) => setOptions({ maxChars: Number(event.target.value) })}
              onBlur={() => setOptions({ maxChars: Math.min(80, Math.max(20, Math.round(maxChars) || 42)) })}
            />
          </div>
        </div>

        <Button size="lg" className="w-full" disabled={!file || !device || busy} onClick={start}>
          {t("start")}
        </Button>
      </CardContent>
    </Card>
  );
}
