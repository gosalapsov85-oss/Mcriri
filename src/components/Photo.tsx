"use client";

import { useState } from "react";
import { publicImageUrl } from "@/lib/image-url";

type Props = { src: string; alt: string; className?: string; sizes?: string };

// Plain lazy images that go through our own domain. If a request fails, retry once
// with a cache-busting suffix so the browser does not keep an empty result.
export default function Photo({ src, alt, className }: Props) {
  const base = publicImageUrl(src);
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
