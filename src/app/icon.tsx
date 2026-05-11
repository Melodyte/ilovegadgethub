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
          background: "#0B1220",
          borderRadius: 14,
          color: "white",
          fontSize: 34,
          fontWeight: 800,
          letterSpacing: -1,
          fontFamily: "sans-serif",
        }}
      >
        <span>I</span>
        <span style={{ color: "#E11D48", fontSize: 28, margin: "0 2px" }}>♥</span>
        <span>G</span>
      </div>
    ),
    size,
  );
}
