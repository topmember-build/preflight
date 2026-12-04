import { ImageResponse } from "next/og";

export const alt = "Preflight — know your exit before you enter";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#06080b",
          backgroundImage:
            "radial-gradient(circle at 85% 0%, rgba(201,244,90,0.16), transparent 45%), radial-gradient(circle at 0% 100%, rgba(201,244,90,0.07), transparent 40%)",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="44" height="44" viewBox="0 0 22 22" fill="none">
            <path
              d="M3 19V6.5L6.5 3H19"
              stroke="#c9f45a"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M8 19v-7.5L11.5 8H19"
              stroke="#c9f45a"
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="15.4" cy="15.4" r="2.4" stroke="#c9f45a" strokeWidth="1.6" />
          </svg>
          <div
            style={{
              fontSize: 26,
              letterSpacing: "0.22em",
              color: "#ffffff",
              fontWeight: 600,
            }}
          >
            PREFLIGHT
          </div>
          <div
            style={{
              fontSize: 18,
              letterSpacing: "0.16em",
              color: "#8a919c",
              textTransform: "uppercase",
            }}
          >
            exit risk · Solana
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div
            style={{
              fontSize: 84,
              lineHeight: 1.02,
              letterSpacing: "-0.045em",
              color: "#ffffff",
              maxWidth: 940,
            }}
          >
            Know your exit before you enter.
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.45, color: "#9aa1ac", maxWidth: 820 }}>
            One verdict and one max safe exit size for Solana long-tail tokens, priced against live
            pool depth.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 28,
            fontSize: 20,
            color: "#6f7681",
            letterSpacing: "0.06em",
          }}
        >
          <span>CoinGecko depth</span>
          <span style={{ color: "#2a2f37" }}>|</span>
          <span>Jupiter quotes</span>
          <span style={{ color: "#2a2f37" }}>|</span>
          <span>Helius balances</span>
        </div>
      </div>
    ),
    size,
  );
}
