import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { cardOf } from "@/domain/card";
import { guideStoreFromEnvironment } from "@/guides/store";

export const alt = "OAuth app setup and approval guide";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const record = await guideStoreFromEnvironment().get((await params).slug);
  if (record === null) {
    notFound();
  }
  const card = cardOf(record);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#fafaf9",
          color: "#1c1917",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, color: "#57534e" }}>OAuth Runway</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700 }}>{card.name}</div>
          <div style={{ display: "flex", marginTop: 28 }}>
            <div style={{ display: "flex", border: "3px solid #1c1917", borderRadius: 999, padding: "10px 32px", fontSize: 40 }}>
              {card.difficulty}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 34, gap: 10 }}>
          <div style={{ display: "flex" }}>{`${card.effort} of work · wait: ${card.wait.toLowerCase()}`}</div>
          <div style={{ display: "flex", color: "#57534e" }}>{card.gateLabel}</div>
        </div>
      </div>
    ),
    size,
  );
}
