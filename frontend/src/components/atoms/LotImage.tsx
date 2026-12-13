const PLACEHOLDER = '/images/lot-placeholder.svg';

type LotImageProps = {
  src?: string;
  alt: string;
};

// Shows a neutral placeholder when the lot has no image.
export function LotImage({ src, alt }: LotImageProps) {
  return (
    <img
      className="lot-image"
      src={src ?? PLACEHOLDER}
      alt={src ? alt : ''}
      width={400}
      height={300}
      loading="lazy"
    />
  );
}
