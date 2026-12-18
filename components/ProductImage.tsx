import { imgSrcSet, type ProductImage as Img } from "@/lib/products";

// Pre-sized square photos with srcset: the browser picks 640px or 1254px based on
// screen size and pixel density. Works with static export (no image server needed);
// with Shopify, both sizes come from Shopify's image CDN.
export default function ProductImage({
  image,
  sizes,
  priority = false,
  className,
}: {
  image: Img;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.url640}
      srcSet={imgSrcSet(image)}
      sizes={sizes}
      alt={image.alt}
      width={1254}
      height={1254}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={className ? `photo ${className}` : "photo"}
    />
  );
}
