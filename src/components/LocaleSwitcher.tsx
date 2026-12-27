"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("nav");

  return (
    <div role="group" aria-label={t("language")} className="flex gap-1">
      {routing.locales.map((other) => (
        <Link
          key={other}
          href={pathname}
          locale={other}
          aria-current={other === locale ? "true" : undefined}
          className="rounded-md px-2 py-1 uppercase aria-current:bg-muted aria-current:font-semibold"
        >
          {other}
        </Link>
      ))}
    </div>
  );
}
