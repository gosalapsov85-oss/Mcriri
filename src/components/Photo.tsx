"use client";

import { useState } from "react";

type Props = { src: string; alt: string; className?: string; sizes?: string; width?: number };

// Storage photos are loaded by the browser directly: they are already compressed on
// upload, and going through the serverless proxy made images queue up one by one.
export default function Photo({ src, alt, className }: Props) {
  const [attempt, setAttempt] = useState(0);
  return (
    <img
      key={attempt}
      src={attempt ? `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}` : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setAttempt(current => (current < 1 ? current + 1 : current))}
    />
  );
}
