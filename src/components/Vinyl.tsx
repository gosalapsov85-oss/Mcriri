"use client";
import { DEFAULT_RPM, RPM_MAX, RPM_MIN } from "@/config/site-config";

// Stable per-photo variations avoid animation jumps on re-render and hydration.
function motionFor(src: string, index: number) {
  let hash = index + 1;
  for (let i = 0; i < src.length; i++) hash = (Math.imul(hash, 31) + src.charCodeAt(i)) >>> 0;
  return { duration: 35 + hash % 55, reverse: hash % 2 === 0, delay: -(hash % 30) };
}
export default function Vinyl({ rpm = DEFAULT_RPM, bottom = false, photos = [] }: { rpm?: number; bottom?: boolean; photos?: string[] }) {
  const safeRpm = Math.max(RPM_MIN, Math.min(RPM_MAX, Number.isFinite(rpm) ? rpm : DEFAULT_RPM));
  // All selected photos get a place. As the collection grows, scale the cards
  // to fit the available circumference instead of silently dropping images.
  const size = Math.min(14, 190 / Math.max(photos.length, 1));
  return <div className={`vinyl-wrap ${bottom ? "vinyl-bottom" : ""}`} aria-label={`Виниловая пластинка SIDE ${bottom ? "B" : "A"}`}>
    <div className="vinyl" style={{ animationDuration: `${60 / safeRpm}s`, animationDirection: bottom ? "reverse" : "normal" }}>
      <div className="vinyl-shine" />
      {photos.length ? photos.map((src, i) => {
        const angle = (2 * Math.PI * i / photos.length) - Math.PI / 2;
        const motion = motionFor(src, i);
        return <div className="vinyl-photo-anchor" key={`${src}-${i}`} style={{ left: `${50 + 36 * Math.cos(angle)}%`, top: `${50 + 36 * Math.sin(angle)}%`, width: `${size}%` }}>
          <div className="vinyl-photo-spin" style={{ animationDuration: `${motion.duration}s`, animationDirection: motion.reverse ? "reverse" : "normal", animationDelay: `${motion.delay}s` }}>
            <div className="vinyl-photo-image"><img src={src} alt="Работа мастера на виниле" loading="lazy" decoding="async" /></div>
          </div>
        </div>;
      }) : <div className="vinyl-photo-anchor vinyl-empty" aria-hidden="true"><span>＋</span></div>}
      <div className="record-label"><span>МС РИРИ 💿</span><strong>SIDE {bottom ? "B" : "A"}</strong><small>LIMITED PRESS<br/>MOSCOW · STUDIO</small><i /></div>
    </div>
  </div>;
}
