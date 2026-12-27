import { use } from "react";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default function AboutPage({ params }: PageProps<"/[locale]/about">) {
  setRequestLocale(use(params).locale);
  const t = useTranslations("about");

  return (
    <article className="space-y-6 py-6">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <section className="space-y-1">
        <h2 className="font-medium">{t("howTitle")}</h2>
        <p className="text-muted-foreground">{t("how")}</p>
      </section>
      <section className="space-y-1">
        <h2 className="font-medium">{t("privacyTitle")}</h2>
        <p className="text-muted-foreground">{t("privacy")}</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-medium">FAQ</h2>
        {([1, 2, 3, 4] as const).map((n) => (
          <details key={n} className="rounded-lg border p-3">
            <summary className="cursor-pointer">{t(`faq.q${n}`)}</summary>
            <p className="pt-2 text-muted-foreground">{t(`faq.a${n}`)}</p>
          </details>
        ))}
      </section>
      <Link href="/" className="underline">
        {t("back")}
      </Link>
    </article>
  );
}
