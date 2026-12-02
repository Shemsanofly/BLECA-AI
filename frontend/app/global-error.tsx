"use client";
import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** Last resort if the root layout itself fails: plain HTML, no app providers available. */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { reportError(error, "root-crash"); }, [error]);
  return (
    <html lang="en">
      <head><title>BLECA AI</title></head>
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#f8fafc" }}>
        <main style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Something went wrong · Hitilafu imetokea</h1>
          <button onClick={reset} style={{ marginTop: 12, padding: "10px 16px", borderRadius: 12, border: 0, background: "#047857", color: "#fff", fontWeight: 600 }}>
            Try again · Jaribu tena
          </button>
        </main>
      </body>
    </html>
  );
}
