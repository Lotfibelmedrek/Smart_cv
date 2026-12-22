import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt =
  "Smart CV Matcher DZ — analyse IA de CV, matching et offres d'emploi en Algérie";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const chips = ["FR · EN · AR", "40+ offres tech", "Salaires en DZD", "Bots Telegram & WhatsApp"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "68px 76px",
          background: "linear-gradient(135deg, #070b14 0%, #0b1220 55%, #111c36 100%)",
          color: "#e8eefb",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -140,
            right: -100,
            width: 460,
            height: 460,
            borderRadius: 999,
            background: "rgba(56,189,248,0.20)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -180,
            left: 180,
            width: 420,
            height: 420,
            borderRadius: 999,
            background: "rgba(129,140,248,0.16)",
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "linear-gradient(135deg, #38bdf8, #818cf8)",
              color: "#04121f",
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            SC
          </div>
          <div style={{ display: "flex", gap: 8, fontSize: 26, fontWeight: 700 }}>
            <span>Smart CV Matcher</span>
            <span style={{ color: "#38bdf8" }}>DZ</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 940 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 14,
              fontSize: 68,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: -2.5,
            }}
          >
            <span>Votre CV mérite les</span>
            <span style={{ color: "#38bdf8" }}>bonnes offres.</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "#a9b7d0",
              lineHeight: 1.35,
              maxWidth: 800,
            }}
          >
            Analyse de CV par IA · matching sémantique · CV sur-mesure · entretiens — en Algérie.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {chips.map((chip) => (
            <div
              key={chip}
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: 999,
                border: "1px solid rgba(56,189,248,0.35)",
                background: "rgba(56,189,248,0.08)",
                fontSize: 20,
                color: "#bae6fd",
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
