import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 14,
        }}
      >
        <div
          style={{
            width: 30,
            height: 48,
            borderRadius: 11,
            border: "3px solid #0F172A",
            background: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", top: 4, width: 12, height: 3, borderRadius: 999, background: "#94A3B8" }} />
          <div style={{ position: "absolute", bottom: 4, width: 5, height: 5, borderRadius: 999, background: "#CBD5E1" }} />
          <span style={{ color: "#E11D48", fontSize: 22, lineHeight: 1 }}>♥</span>
        </div>
      </div>
    ),
    size,
  );
}
