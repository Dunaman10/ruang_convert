import { use } from "react";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Converter } from "@/components/converter/Converter";

export default function HomePage({ params }: PageProps<"/[locale]">) {
  setRequestLocale(use(params).locale);
  const t = useTranslations("hero");

  return (
    <div className="space-y-6">
      <section className="space-y-2 py-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </section>
      <Converter />
    </div>
  );
}
