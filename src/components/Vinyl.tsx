"use client";
import Photo from "@/components/Photo";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_RPM, RPM_MAX, RPM_MIN } from "@/config/site-config";

const SLOT_COUNT = 8;
const PLUS_SEEN_KEY = "mcriri:vinyl-plus-seen";
function motionFor(index: number) {
  // Stable, varied speeds and directions, independent of the artwork currently in the slot.
  return { duration: 38 + (index * 19) % 51, reverse: index % 2 === 0, delay: -(index * 7) };
}
export default function Vinyl({ rpm = DEFAULT_RPM, bottom = false, photos = [] }: { rpm?: number; bottom?: boolean; photos?: string[] }) {
  const safeRpm = Math.max(RPM_MIN, Math.min(RPM_MAX, Number.isFinite(rpm) ? rpm : DEFAULT_RPM));
  const [slots, setSlots] = useState<string[]>([]);
  // The "+" hint is a one-time greeting: returning visitors only see a black card.
  const [showPlus, setShowPlus] = useState(false);
  const anchors = useRef<(HTMLDivElement | null)[]>([]);
  const nextPhoto = useRef(SLOT_COUNT);
  // The parent can create a new array on any render; only reset when its contents change.
  const photoKey = JSON.stringify(photos);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(PLUS_SEEN_KEY)) {
        setShowPlus(true);
        window.localStorage.setItem(PLUS_SEEN_KEY, "1");
      }
    } catch { /* storage can be blocked; the card simply stays black */ }
  }, []);

  useEffect(() => {
    const list: string[] = JSON.parse(photoKey);
    nextPhoto.current = SLOT_COUNT;
    setSlots(list.length ? Array.from({ length: SLOT_COUNT }, (_, i) => list[i % list.length]) : []);
    if (list.length <= 1 || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        // IntersectionObserver accounts for overflow clipping by the hero/footer.
        // Swap only after the whole card leaves the visible area, never mid-view.
        if (entry.isIntersecting) continue;
        const index = Number((entry.target as HTMLElement).dataset.slot);
        if (!Number.isInteger(index)) continue;
        const src = list[nextPhoto.current++ % list.length];
        setSlots(current => current.map((item, i) => i === index ? src : item));
      }
    }, { threshold: 0 });
    anchors.current.forEach(anchor => { if (anchor) observer.observe(anchor); });
    return () => observer.disconnect();
  }, [photoKey]);

  return <div className={`vinyl-wrap ${bottom ? "vinyl-bottom" : ""}`} aria-label={`Виниловая пластинка SIDE ${bottom ? "B" : "A"}`}>
    <div className="vinyl" style={{ animationDuration: `${60 / safeRpm}s`, animationDirection: bottom ? "reverse" : "normal" }}>
      <div className="vinyl-shine" />
      {Array.from({ length: SLOT_COUNT }, (_, i) => {
        const angle = (2 * Math.PI * i / SLOT_COUNT) - Math.PI / 2;
        const motion = motionFor(i);
        const src = slots[i];
        return <div className="vinyl-photo-anchor" key={i} data-slot={i} ref={node => { anchors.current[i] = node; }} style={{ left: `${50 + 36 * Math.cos(angle)}%`, top: `${50 + 36 * Math.sin(angle)}%`, width: '14%' }}>
          <div className="vinyl-photo-spin" style={{ animationDuration: `${motion.duration}s`, animationDirection: motion.reverse ? "reverse" : "normal", animationDelay: `${motion.delay}s` }}>
            <div className={`vinyl-photo-image ${src ? '' : 'vinyl-photo-empty'}`}>{src ? <Photo width={640} src={src} alt="Работа мастера на виниле" sizes="14vw"/> : showPlus ? <span aria-hidden="true">＋</span> : null}</div>
          </div>
        </div>;
      })}
      <div className="record-label"><span>МС РИРИ 💿</span><strong>SIDE {bottom ? "B" : "A"}</strong><small>LIMITED PRESS<br/>MOSCOW · STUDIO</small><i /></div>
    </div>
  </div>;
}
