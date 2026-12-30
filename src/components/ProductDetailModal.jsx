import { useEffect, useState } from 'react';
import { X, ArrowRight, ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { api } from '../lib/api.js';
import { ProductVisual } from './ProductVisual.jsx';
import { StarRating } from './StarRating.jsx';
import { formatINR, getDiscountInfo } from '../lib/currency.js';

export function ProductDetailModal({
  product,
  cartProductIds,
  viewedProductIds,
  onClose,
  onAddToCart,
  onBuyNow,
  onSelectProduct,
}) {
  const [variant, setVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pairings, setPairings] = useState([]);
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError, setPairingError] = useState(null);

  useEffect(() => {
    if (!product) return;
    setVariant(product.variants[0] || 'Standard');
    setQuantity(1);
    setPairings([]);
    setPairingError(null);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const isOutOfStock = product.stock === 0;
  const isLowStock = product.stock > 0 && product.stock <= product.lowStockThreshold;
  const { mrp, percent: discountPct } = getDiscountInfo(product.price, product.mrp);

  async function loadPairings() {
    setPairingLoading(true);
    setPairingError(null);
    try {
      const res = await api.getRecommendations({
        prompt: `Suggest complementary products that pair well with ${product.name} (${product.material}, ${product.category}).`,
        focusProductId: product.id,
        cartProductIds,
        viewedProductIds,
      });
      setPairings(res.recommendations);
    } catch (err) {
      setPairingError(err.message);
    } finally {
      setPairingLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="w-full max-w-[1160px] max-h-[92vh] overflow-y-auto bg-white border border-[#D5D9D9] rounded-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3 bg-[#F7F8F8] border-b border-[#D5D9D9]">
          <div className="flex items-center gap-2 text-xs text-[#565959]">
            <span className="font-medium text-[#007185]">{product.category}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono tabular-nums">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-1.5 -mr-1 text-[#565959] hover:text-[#0F1111] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 md:p-7 items-start">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full rounded-md overflow-hidden border border-[#E5E7EB] bg-[#F4F5F6]">
              <ProductVisual product={product} />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div>
              <p className="text-xs font-medium text-[#007185] mb-1">{product.material}</p>
              <h2 className="text-xl md:text-2xl font-bold text-[#0F1111] leading-snug mb-2">
                {product.name}
              </h2>
              <StarRating rating={product.rating} reviewCount={product.reviewCount} />
            </div>

            <div className="pt-3 border-t border-[#E5E7EB]">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                {discountPct > 0 && (
                  <span className="text-lg font-medium text-[#CC0C39] tabular-nums">
                    -{discountPct}%
                  </span>
                )}
                <span className="text-3xl font-bold text-[#0F1111] tabular-nums">
                  {formatINR(product.price)}
                </span>
              </div>
              {mrp && (
                <p className="text-xs text-[#565959] mt-1 tabular-nums">
                  List Price: <span className="line-through">{formatINR(mrp)}</span>
                </p>
              )}
              <p className="text-xs text-[#047857] font-medium mt-1">
                Eligible for free delivery on orders over ₹10,000
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0F1111] mb-2">
                Finish: <span className="font-normal text-[#565959]">{variant}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVariant(v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                      variant === v
                        ? 'border-[#D97706] bg-[#FFFBEB] text-[#0F1111]'
                        : 'border-[#D5D9D9] bg-white text-[#0F1111] hover:border-[#0F1111]'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#374151]">{product.description}</p>

            {product.specs && product.specs.length > 0 && (
              <div className="pt-3 border-t border-[#E5E7EB]">
                <p className="text-xs font-bold text-[#0F1111] mb-2">About this item</p>
                <dl className="divide-y divide-[#F1F3F6] text-xs">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex justify-between gap-4 py-2">
                      <dt className="text-[#565959] font-medium">{spec.label}</dt>
                      <dd className="text-[#0F1111] text-right tabular-nums">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <div className="lg:col-span-3">
            <div className="border border-[#D5D9D9] rounded-md p-4 bg-[#FFFFFF] space-y-3">
              <p className="text-2xl font-bold text-[#0F1111] tabular-nums">
                {formatINR(product.price * quantity)}
              </p>
              <p className="text-xs text-[#565959]">
                FREE delivery on orders over ₹10,000. Express dispatch within 24 hours.
              </p>

              <div className="text-sm font-semibold">
                {isOutOfStock ? (
                  <span className="text-[#B91C1C]">Currently unavailable</span>
                ) : isLowStock ? (
                  <span className="text-[#B45309] tabular-nums">
                    Only {product.stock} left in stock
                  </span>
                ) : (
                  <span className="text-[#047857]">In Stock</span>
                )}
              </div>

              {!isOutOfStock && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="pdp-qty" className="font-medium text-[#0F1111]">
                    Qty:
                  </label>
                  <select
                    id="pdp-qty"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="px-2.5 py-1.5 bg-[#F0F2F2] border border-[#D5D9D9] rounded-sm text-[#0F1111] focus:outline-none focus:border-[#D97706]"
                  >
                    {Array.from({ length: Math.min(10, product.stock) }, (_, i) => i + 1).map(
                      (num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      )
                    )}
                  </select>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => {
                    onAddToCart(product, variant || product.variants[0] || 'Standard', quantity);
                    onClose();
                  }}
                  className="w-full py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-45 border border-[#FCD200] rounded-full transition-colors cursor-pointer"
                >
                  {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => {
                    onBuyNow(product, variant || product.variants[0] || 'Standard', quantity);
                    onClose();
                  }}
                  className="w-full py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-45 border border-[#FF8F00] rounded-full transition-colors cursor-pointer"
                >
                  Buy Now
                </button>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] space-y-2 text-xs text-[#565959]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#007185] shrink-0" />
                  <span>UPI, Card &amp; Cash on Delivery</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#007185] shrink-0" />
                  <span>Tracked studio delivery</span>
                </div>
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#007185] shrink-0" />
                  <span>30-day return guarantee</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#D5D9D9] bg-[#F7F8F8] px-5 md:px-7 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0F1111]">
                Frequently bought together
              </h3>
              <p className="text-xs text-[#565959]">
                AI-matched in-stock recommendations based on this product.
              </p>
            </div>
            {pairings.length === 0 && (
              <button
                type="button"
                onClick={loadPairings}
                disabled={pairingLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F1111] bg-white border border-[#D5D9D9] hover:border-[#0F1111] rounded-sm cursor-pointer disabled:opacity-60"
              >
                {pairingLoading ? 'Finding pairings...' : 'Load AI pairings'}
                {!pairingLoading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {pairingError && <p className="text-xs text-[#B91C1C]">{pairingError}</p>}

          {pairings.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {pairings.map(({ product: pick, reason }) => (
                <button
                  key={pick.id}
                  type="button"
                  onClick={() => onSelectProduct(pick)}
                  className="group text-left bg-white border border-[#D5D9D9] rounded-md p-3 flex gap-3 items-start hover:border-[#0F1111] cursor-pointer"
                >
                  <div className="w-20 aspect-[4/3] shrink-0 rounded-sm overflow-hidden bg-[#F4F5F6]">
                    <ProductVisual product={pick} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#007185] group-hover:underline line-clamp-2">
                      {pick.name}
                    </p>
                    <p className="text-sm font-bold text-[#0F1111] tabular-nums mt-0.5">
                      {formatINR(pick.price)}
                    </p>
                    <p className="text-[11px] text-[#565959] line-clamp-2 mt-0.5">{reason}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
