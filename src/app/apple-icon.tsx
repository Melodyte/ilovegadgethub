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
          background: "#0B1220",
          color: "white",
          fontSize: 90,
          fontWeight: 800,
          letterSpacing: -3,
          fontFamily: "sans-serif",
        }}
      >
        <span>I</span>
        <span style={{ color: "#E11D48", fontSize: 76, margin: "0 6px" }}>♥</span>
        <span>G</span>
      </div>
    ),
    size,
  );
}
