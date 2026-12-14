import { ImageResponse } from "next/og";

export const alt = "Tell me about your space · slowly organizing";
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
          background: "#FAF8F5",
          color: "#1A1A1A",
          padding: "80px",
        }}
      >
        <div style={{ fontSize: 32, letterSpacing: 2 }}>slowly organizing</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, lineHeight: 1.05 }}>Tell me about your space</div>
          <div style={{ fontSize: 34, color: "#5E5A55", marginTop: 24 }}>
            Small-space help for families. A few questions, a few photos.
          </div>
        </div>
      </div>
    ),
    size
  );
}
