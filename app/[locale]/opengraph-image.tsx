import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { routing, isRtlLocale, type Locale } from "@/i18n/routing";

export const alt = "Next.js Boilerplate";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Render one card per locale at build time rather than on first scrape. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Social preview card, rendered at build time per locale.
 *
 * Deliberately text-only and system-font: `next/og` runs in a constrained
 * runtime where a custom font has to be fetched and passed in as an ArrayBuffer,
 * and a missing font file fails the whole build. Add one here when the brand
 * needs it — see the `fonts` option on `ImageResponse`.
 */
export default async function OpengraphImage({ params }: { params: { locale: Locale } }) {
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "metadata.default" });
  const isRtl = isRtlLocale(locale);

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "80px",
          background: "#09090b",
          color: "#fafafa",
          direction: isRtl ? "rtl" : "ltr",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: "#fafafa",
            marginBottom: 40,
          }}
        />
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1 }}>{t("title")}</div>
        <div style={{ fontSize: 32, color: "#a1a1aa", marginTop: 24, maxWidth: 900 }}>
          {t("description")}
        </div>
      </div>
    ),
    size
  );
}
