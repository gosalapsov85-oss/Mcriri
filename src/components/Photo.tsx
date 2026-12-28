type Props = { src: string; alt: string; sizes?: string; className?: string };

// Plain lazy images: no server-side optimiser in the path, so a slow or blocked
// image endpoint can never hold up the page.
export default function Photo({ src, alt, className }: Props) {
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />;
}
