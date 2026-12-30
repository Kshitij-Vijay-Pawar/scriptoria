import { ImageResponse } from "next/og";

export const alt = "Scriptoria — From imagination to cinema";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#f7f4ee",
          color: "#1a1918",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        {/* Subtle archival border frame */}
        <div
          style={{
            position: "absolute",
            inset: "24px",
            border: "1px solid #d9d2c5",
            borderRadius: "12px",
            display: "flex",
          }}
        />

        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#1e3a5f",
                color: "#f7f4ee",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              S
            </div>
            <span
              style={{
                fontSize: "28px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
              }}
            >
              Scriptoria
            </span>
          </div>

          <span
            style={{
              fontFamily: "monospace",
              fontSize: "16px",
              color: "#6b655c",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            INT. WRITER&apos;S ROOM - NIGHT
          </span>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "920px",
          }}
        >
          <div
            style={{
              fontSize: "68px",
              lineHeight: 1.08,
              fontWeight: 700,
              letterSpacing: "-0.03em",
              color: "#1a1918",
            }}
          >
            From imagination to cinema.
          </div>
          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#57524a",
            }}
          >
            Private-first screenplay studio with Story Bible, collaboration,
            print-ready PDF &amp; JSON export, and a reader feed.
          </div>
        </div>

        {/* Bottom Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #dfd8cb",
            paddingTop: "24px",
            fontFamily: "sans-serif",
            fontSize: "18px",
            color: "#6b655c",
          }}
        >
          <span>Write • Collaborate • Publish</span>
          <span style={{ color: "#1e3a5f", fontWeight: 600 }}>
            scriptoria-weld.vercel.app
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
