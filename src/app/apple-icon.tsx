import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #EAF4FF 0%, #DCEBFF 100%)",
        }}
      >
        <div
          style={{
            width: 92,
            height: 148,
            borderRadius: 28,
            border: "8px solid #0F172A",
            background: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", top: 14, width: 34, height: 8, borderRadius: 999, background: "#94A3B8" }} />
          <div style={{ position: "absolute", bottom: 12, width: 14, height: 14, borderRadius: 999, background: "#CBD5E1" }} />
          <span style={{ color: "#E11D48", fontSize: 68, lineHeight: 1 }}>♥</span>
        </div>
      </div>
    ),
    size,
  );
}
