import { ImageResponse } from "next/og";

export const runtime = "edge";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(90deg,#2563eb,#0ea5e9,#10b981)",
          color: "white",
          fontSize: 54,
          fontWeight: 700,
        }}
      >
        ilovegadgethub
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
