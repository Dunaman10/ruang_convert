import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { ServiceWorker } from "@/components/ServiceWorker";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("title"), description: t("description") };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("nav");

  return (
    <html lang={locale} className={sans.variable} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NextIntlClientProvider>
            <header className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">
              <Link href="/" className="font-semibold">
                Ruang Convert
              </Link>
              <nav className="flex items-center gap-3 text-sm">
                <Link href="/about" className="hover:underline">
                  {t("about")}
                </Link>
                <LocaleSwitcher />
                <ThemeToggle />
              </nav>
            </header>
            <main className="mx-auto max-w-3xl px-4 pb-16">{children}</main>
            <ServiceWorker />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
