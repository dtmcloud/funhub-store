import Link from "next/link";
import ProductImage from "./ProductImage";
import { QuickAdd } from "./CartBits";
import { formatPrice, isNew, toCartItem, type Product } from "@/lib/products";

type CardProps = {
  product: Product;
  /** heading level for the product name: 2 on pages where the grid is the main content, else 3 */
  level?: 2 | 3;
  /** first cards on screen: load the photo straight away (first one with top priority) */
  priority?: boolean;
  eager?: boolean;
};

export default function ProductCard({ product, level = 3, priority = false, eager = false }: CardProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article className="card">
      <Link
        href={`/products/${product.slug}`}
        className="card-art"
        // includes the visible NEW / SOLD OUT label so screen readers say the same thing
        aria-label={[product.name, !product.available ? "sold out" : isNew(product) ? "new" : ""].filter(Boolean).join(", ")}
      >
        {isNew(product) && product.available && <span className="card-flag flag-new">NEW</span>}
        {!product.available && <span className="card-flag flag-out">SOLD OUT</span>}
        <ProductImage
          image={product.images[0]}
          sizes="(max-width: 520px) 50vw, (max-width: 860px) 33vw, 300px"
          priority={priority}
          eager={eager}
        />
      </Link>
      <div className="card-body">
        <Heading className="h4">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </Heading>
        <p className="muted small">{product.tagline}</p>
        <div className="card-foot">
          <span className="price">{formatPrice(product.price)}</span>
          <QuickAdd item={toCartItem(product)} available={product.available} />
        </div>
      </div>
    </article>
  );
}

/**
 * `main`: the grid is the page's main content (shop, category). Its product names become h2s
 * and the first row of photos loads straight away, since it's what people see first.
 */
export function ProductGrid({ products, main = false }: { products: Product[]; main?: boolean }) {
  return (
    <div className="grid">
      {products.map((p, i) => (
        <ProductCard key={p.slug} product={p} level={main ? 2 : 3} priority={main && i === 0} eager={main && i < 4} />
      ))}
    </div>
  );
}
