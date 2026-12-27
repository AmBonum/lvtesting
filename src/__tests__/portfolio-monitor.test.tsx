import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { ReactNode } from "react";
import PortfolioPage from "@/app/portfolio/page";
import { experience } from "@/data/content";
import { translations } from "@/i18n";
import type { Locale } from "@/i18n/types";

vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/ui/ScrollReveal", () => ({
  ScrollReveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const ROOT = resolve(__dirname, "../..");
const SELF = resolve(__filename);
const LOCALES = Object.keys(translations) as Locale[];

function collectFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return collectFiles(path);
    return resolve(path) === SELF ? [] : [path];
  });
}

/* The Monitor card must not send visitors to a test deployment. The built
   `out/` is derived from these two trees and is grepped after the build. */
describe("no test deployment address is published", () => {
  const files = ["src", "public"].flatMap((dir) => collectFiles(join(ROOT, dir)));

  it("finds no workers.dev address in src or public", () => {
    expect(files.length).toBeGreaterThan(20);
    const offenders = files
      .filter((file) => /[a-z0-9-]\.workers\.dev/i.test(readFileSync(file, "utf8")))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});

describe("Monitor card", () => {
  function openMonitor() {
    cleanup();
    render(<PortfolioPage />);
    fireEvent.click(screen.getByRole("button", { name: "Expand Monitor zo slovenčiny" }));
  }

  it("has no visit link, while the subenai card keeps its own", () => {
    cleanup();
    render(<PortfolioPage />);
    const visit = translations.en.portfolio.subenai.visitSite;
    expect(screen.getByRole("link", { name: visit })).toHaveAttribute("href", "https://subenai.sk");
    openMonitor();
    expect(
      screen.queryByRole("link", { name: translations.en.portfolio.monitor.visitSite }),
    ).not.toBeInTheDocument();
  });

  it("shows the app icon as decoration next to the wordmark", () => {
    openMonitor();
    const icon = document.querySelector('img[src="/monitor-icon.jpeg"]');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("alt", "");
    expect(icon).toHaveAttribute("width", "60");
    expect(icon).toHaveAttribute("height", "60");
    expect(existsSync(join(ROOT, "public/monitor-icon.jpeg"))).toBe(true);
  });

  it("carries the approved Slovak text word for word", () => {
    const { tagline, description, features } = translations.sk.portfolio.monitor;
    expect(tagline).toBe(
      "Monitor zo slovenčiny je vzdelávacia webová aplikácia na prípravu na Testovanie 9. Žiaci sa v nej učia a skúšajú si testy, rodičia sledujú ich pokrok, učitelia zadávajú úlohy celej triede a lektorka spravuje všetko z jedného miesta.",
    );
    expect(description).toBe(
      "Navrhujem ju a programujem celú, od databázy po dizajn. Spája knižnicu učiva, interaktívne testy a diktáty, doučovacie hodiny a prácu so školami. Funguje na počítači aj na telefóne a dá sa ovládať klávesnicou.",
    );
    expect(features).toEqual([
      "Knižnica učiva: teória, pojmové mapy, testy a diktáty s nahrávkou",
      "Interaktívne testy s automatickým vyhodnotením a bodovaním",
      "Zadania pre triedy: žiak sa pripojí kódom bez registrácie, učiteľ vidí výsledky",
      "Licencie pre školy so skúšobným mesiacom",
      "Rodičovský účet: prepojenie s dieťaťom, prehľad pokroku a balíčky",
      "Doučovacie hodiny: kalendár, predplatené hodiny a pravidlá storna",
      "Balíčky, kupóny a platobná brána Stripe",
      "Administrácia: editor testov a materiálov, ľudia, prehľady, šifrované zálohy",
      "Ochrana údajov detí: súhlas rodiča, export a výmaz údajov",
      "Bezpečné vydávanie súborov z Cloudflare R2 s označením kópií",
      "Navrhnuté podľa WCAG 2.2 AA, s testami prístupnosti, bezpečnosti a výkonu",
    ]);
  });
});

/* Monitor's own accessibility statement says it does not meet every criterion,
   so the site may only say the work follows the standard. */
describe("WCAG is named as the guideline followed, never as a met level", () => {
  const QUALIFIER: Record<Locale, RegExp> = {
    en: /following WCAG 2\.2 AA/,
    sk: /podľa WCAG 2\.2 AA/,
    cs: /podle WCAG 2\.2 AA/,
    de: /nach WCAG 2\.2 AA/,
    es: /según WCAG 2\.2 AA/,
  };

  const strings = (value: unknown): string[] =>
    typeof value === "string"
      ? [value]
      : Object.values(value as Record<string, unknown>).flatMap(strings);

  it.each(LOCALES)("%s qualifies every mention", (locale) => {
    const mentions = strings(translations[locale]).filter((s) => s.includes("WCAG"));
    expect(mentions.length).toBeGreaterThan(0);
    for (const mention of mentions) expect(mention).toMatch(QUALIFIER[locale]);
  });

  it("does the same in the fallback content and the AI-discovery files", () => {
    const mentions = [
      ...strings(experience),
      ...["public/llms.txt", "public/llms-full.txt"].flatMap((file) =>
        readFileSync(join(ROOT, file), "utf8").split("\n"),
      ),
    ].filter((s) => s.includes("WCAG"));
    expect(mentions.length).toBeGreaterThan(0);
    for (const mention of mentions) expect(mention).toMatch(QUALIFIER.en);
  });
});
