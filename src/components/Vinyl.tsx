"use client";
import { DEFAULT_RPM } from "@/config/site-config";
export default function Vinyl({ rpm = DEFAULT_RPM, bottom = false, stickers = ["67", "ДИНАСТИЯ", "ПРОРВЁМСЯ ✦"] }: { rpm?: number; bottom?: boolean; stickers?: string[] }) {
  const safeRpm = Math.max(.25, Math.min(4, rpm || DEFAULT_RPM));
  return <div className={`vinyl-wrap ${bottom ? "vinyl-bottom" : ""}`} aria-label={`Виниловая пластинка SIDE ${bottom ? "B" : "A"}`}>
    <div className="vinyl" style={{ animationDuration: `${60 / safeRpm}s` }}>
      <div className="vinyl-shine" />
      <div className="record-badge badge-one">{stickers[0] || "67"}</div>
      <div className="record-badge badge-two">{stickers[1] || "ДИНАСТИЯ"}</div>
      <div className="record-badge badge-three">{stickers[2] || "ПРОРВЁМСЯ ✦"}</div>
      <div className="record-photo photo-one" /><div className="record-photo photo-two" />
      <div className="record-label"><span>МС РИРИ 💿</span><strong>SIDE {bottom ? "B" : "A"}</strong><small>LIMITED PRESS<br/>MOSCOW · 2025</small><i /></div>
    </div>
  </div>;
}
