"use client";

import { useState } from "react";
import { publicImageUrl } from "@/lib/image-url";

type Props = { src: string; alt: string; className?: string; sizes?: string; width?: number };

const WIDTHS = [320, 640, 900, 1280];

// Plain lazy images that go through our own domain. If a request fails, retry once
// with a cache-busting suffix so the browser does not keep an empty result.
export default function Photo({ src, alt, className, width = 900 }: Props) {
  const target = WIDTHS.includes(width) ? width : 900;
  const raw = publicImageUrl(src);
  // Ask the server for a resized copy; local files are served as they are.
  const base = raw.startsWith("/img/") ? `${raw}${raw.includes("?") ? "&" : "?"}w=${target}` : raw;
  const [attempt, setAttempt] = useState(0);
  return (
    <img
      key={attempt}
      src={attempt ? `${base}${base.includes("?") ? "&" : "?"}retry=${attempt}` : base}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setAttempt(current => (current < 1 ? current + 1 : current))}
    />
  );
}
