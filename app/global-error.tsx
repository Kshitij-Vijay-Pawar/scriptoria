"use client";

export default function RootGlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f7f4ee",
          color: "#1a1918",
          fontFamily: "system-ui, sans-serif",
          padding: "24px",
          textAlign: "center",
        }}
      >
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: "28px", margin: 0 }}>
          Something went wrong
        </h1>
        <p style={{ marginTop: "8px", maxWidth: "420px", fontSize: "14px", color: "#57524a" }}>
          An unexpected application error occurred. Your local screenplay drafts
          remain safely buffered in your browser.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            marginTop: "20px",
            padding: "8px 18px",
            borderRadius: "6px",
            border: "none",
            backgroundColor: "#1e3a5f",
            color: "#ffffff",
            fontSize: "13px",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Reload application
        </button>
      </body>
    </html>
  );
}
