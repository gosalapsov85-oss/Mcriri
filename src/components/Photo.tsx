import Image from "next/image";

type Props = { src: string; alt: string; sizes?: string; className?: string };

// Local artwork goes through the optimiser. Remote photos are loaded straight from
// storage: asking the server to fetch and resize multi-megabyte originals made the
// first paint wait, so those are plain lazy images instead.
export default function Photo({ src, alt, sizes = "(max-width:700px) 100vw, 33vw", className }: Props) {
  if (src.startsWith("/")) {
    return <Image src={src} alt={alt} fill sizes={sizes} className={className} style={{ objectFit: "cover" }} />;
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />;
}
