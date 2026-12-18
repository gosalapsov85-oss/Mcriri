"use client";
import { DEFAULT_RPM, DEFAULT_STICKERS, RPM_MAX, RPM_MIN } from "@/config/site-config";
export default function Vinyl({ rpm = DEFAULT_RPM, bottom = false, stickers = DEFAULT_STICKERS, photos = [] }: { rpm?: number; bottom?: boolean; stickers?: string[]; photos?: string[] }) {
  const safeRpm = Math.max(RPM_MIN, Math.min(RPM_MAX, Number.isFinite(rpm) ? rpm : DEFAULT_RPM));
  return <div className={`vinyl-wrap ${bottom ? "vinyl-bottom" : ""}`} aria-label={`Виниловая пластинка SIDE ${bottom ? "B" : "A"}`}>
    <div className="vinyl" style={{ animationDuration: `${60 / safeRpm}s`, animationDirection: bottom ? "reverse" : "normal" }}>
      <div className="vinyl-shine" />
      {stickers.slice(0,3).map((sticker,i)=><div key={i} className={`record-badge ${['badge-one','badge-two','badge-three'][i]}`}>{sticker}</div>)}
      {[0,1].map((i)=><div key={i} className={`record-photo ${i===0?'photo-one':'photo-two'} ${photos[i]?'has-photo':'empty-photo'}`}>{photos[i]?<img src={photos[i]} alt="Работа на виниле"/>:<span aria-hidden="true">＋</span>}</div>)}
      <div className="record-label"><span>МС РИРИ 💿</span><strong>SIDE {bottom ? "B" : "A"}</strong><small>LIMITED PRESS<br/>MOSCOW · 67</small><i /></div>
    </div>
  </div>;
}
