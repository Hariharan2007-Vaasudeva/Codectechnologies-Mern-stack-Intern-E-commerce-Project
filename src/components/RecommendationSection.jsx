import { useState } from 'react';
import { RefreshCw, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { ProductVisual } from './ProductVisual.jsx';
import { StarRating } from './StarRating.jsx';
import { formatINR, getDiscountInfo } from '../lib/currency.js';

const QUICK_PROMPTS = [
  'Best home office setup under ₹35,000',
  'Warm lighting and wireless audio picks',
  'Top minimalist gift ideas',
];

export function RecommendationSection({
  cartProductIds,
  viewedProductIds,
  onSelectProduct,
  onQuickAdd,
}) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);

  async function runRecommendations(customPrompt) {
    const query = (customPrompt ?? prompt).trim();
    if (customPrompt) setPrompt(customPrompt);
    setLoading(true);
    setError(null);
    try {
      const data = await api.getRecommendations({
        prompt: query,
        cartProductIds,
        viewedProductIds,
      });
      setSummary(data.summary);
      setItems(data.recommendations);
    } catch (err) {
      setError(err.message);
      setItems([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="ai-curator" className="max-w-[1400px] mx-auto px-4 md:px-6 pb-8">
      <div className="bg-white border border-[#D5D9D9] rounded-md p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-[#0F1111]">
              Recommended for you
            </h2>
            <p className="text-sm text-[#565959] mt-0.5">
              AI-powered picks matched to your budget, room setup, cart, and browsing history.
            </p>
          </div>
          <span className="text-xs text-[#565959] tabular-nums">
            {cartProductIds.length > 0
              ? `Using ${cartProductIds.length} cart item${cartProductIds.length === 1 ? '' : 's'} + live stock`
              : 'Using live in-stock catalog'}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runRecommendations();
          }}
          className="mt-5 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask for recommendations (e.g. quiet desk setup under ₹30,000 with warm lighting)..."
            aria-label="Describe what products you need"
            className="flex-1 px-4 py-2.5 text-sm bg-[#F7F8F8] border border-[#D5D9D9] rounded-sm text-[#0F1111] placeholder:text-[#565959] focus:bg-white focus:border-[#D97706] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-60 rounded-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Finding picks...
              </>
            ) : (
              <>
                Get AI Picks
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={loading}
              onClick={() => runRecommendations(sample)}
              className="px-3 py-1.5 text-xs font-medium text-[#007185] bg-[#F0F7F9] hover:bg-[#E0F0F4] border border-[#C9E2E8] rounded-sm cursor-pointer disabled:opacity-50"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-5 p-4 border border-[#FECACA] bg-[#FEF2F2] rounded-sm">
            <p className="text-sm font-semibold text-[#991B1B] mb-1">
              Recommendations unavailable
            </p>
            <p className="text-xs text-[#7F1D1D] mb-3">{error}</p>
            <button
              type="button"
              onClick={() => runRecommendations()}
              className="px-3 py-1.5 text-xs font-semibold text-[#0F1111] bg-white border border-[#D5D9D9] rounded-sm cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {loading && !error && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="space-y-3 animate-pulse border border-[#E5E7EB] p-4 rounded-md">
                <div className="aspect-[4/3] bg-[#EAEDED] rounded-sm" />
                <div className="h-4 w-3/4 bg-[#EAEDED]" />
                <div className="h-3 w-full bg-[#EAEDED]" />
              </div>
            ))}
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="mt-6">
            {summary && (
              <p className="text-sm font-medium text-[#0F1111] bg-[#F7F8F8] border border-[#E5E7EB] px-4 py-2.5 rounded-sm mb-5">
                {summary}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {items.map(({ product, matchLabel, reason }) => {
                const { mrp, percent: offPct } = getDiscountInfo(product.price, product.mrp);
                return (
                  <article
                    key={product.id}
                    className="group border border-[#D5D9D9] rounded-md p-4 flex flex-col bg-white hover:shadow-md transition-shadow"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="aspect-[4/3] w-full overflow-hidden rounded-sm mb-3 bg-[#F4F5F6] cursor-pointer"
                    >
                      <ProductVisual product={product} />
                    </button>
                    <p className="text-xs font-semibold text-[#007185] mb-1">{matchLabel}</p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left text-sm font-bold text-[#0F1111] hover:text-[#007185] line-clamp-2 cursor-pointer mb-1"
                    >
                      {product.name}
                    </button>
                    <StarRating rating={product.rating} reviewCount={product.reviewCount} />
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-lg font-bold text-[#0F1111] tabular-nums">
                        {formatINR(product.price)}
                      </span>
                      {mrp && (
                        <>
                          <span className="text-xs line-through text-[#565959] tabular-nums">
                            {formatINR(mrp)}
                          </span>
                          <span className="text-xs font-semibold text-[#047857] tabular-nums">
                            {offPct}% off
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#565959] mt-2 mb-4 flex-1 leading-relaxed">
                      {reason}
                    </p>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(product)}
                      className="w-full py-2 text-xs font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-full cursor-pointer"
                    >
                      Add to Cart
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
