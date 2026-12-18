import Link from "next/link";
import ProductImage from "./ProductImage";
import { QuickAdd } from "./CartBits";
import { formatPrice, toCartItem, type Product } from "@/lib/products";

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card">
      <Link href={`/products/${product.slug}`} className="card-art" aria-label={product.name}>
        <ProductImage image={product.images[0]} sizes="(max-width: 520px) 50vw, (max-width: 860px) 33vw, 300px" />
      </Link>
      <div className="card-body">
        <h3 className="h4">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <p className="muted small">{product.tagline}</p>
        <div className="card-foot">
          <span className="price">{formatPrice(product.price)}</span>
          <QuickAdd item={toCartItem(product)} available={product.available} />
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid">
      {products.map((p) => (
        <ProductCard key={p.slug} product={p} />
      ))}
    </div>
  );
}
