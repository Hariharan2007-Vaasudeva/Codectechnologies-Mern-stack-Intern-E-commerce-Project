import { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from './lib/api.js';
import { formatINR, getDiscountInfo } from './lib/currency.js';
import { Header } from './components/Header.jsx';
import { ProductVisual } from './components/ProductVisual.jsx';
import { StarRating } from './components/StarRating.jsx';
import { ProductDetailModal } from './components/ProductDetailModal.jsx';
import { CartDrawer } from './components/CartDrawer.jsx';
import { RecommendationSection } from './components/RecommendationSection.jsx';
import { AccountView } from './components/AccountView.jsx';
import { AdminDashboard } from './components/AdminDashboard.jsx';

const HERO_IMAGE = '/src/assets/images/hero_morrow_living_1797787936328.jpg';

const GATEWAY_CARDS = [
  {
    category: 'Audio',
    title: 'Audio & Acoustics',
    subtitle: 'Speakers & ANC headphones',
    imageUrl: '/src/assets/images/product_monolith_speaker_1797787935602.jpg',
  },
  {
    category: 'Lighting',
    title: 'Desk Lighting',
    subtitle: 'Glare-free opal & steel lamps',
    imageUrl: '/src/assets/images/product_arc_desk_lamp_1797787936673.jpg',
  },
  {
    category: 'Desk',
    title: 'Workspace Hardware',
    subtitle: 'Keyboards, risers & folios',
    imageUrl: '/src/assets/images/product_walnut_keyboard_1797787938347.jpg',
  },
  {
    category: 'Living',
    title: 'Home & Coffee',
    subtitle: 'Stoneware, clocks & trays',
    imageUrl: '/src/assets/images/product_stoneware_carafe_1797787938942.jpg',
  },
];

const DEFAULT_CONFIG = {
  freeShippingThreshold: 10000,
  flatShippingFee: 199,
  taxRate: 0.08,
  hasAdmin: false,
  adminPasscodeConfigured: false,
};

export default function App() {
  const [view, setView] = useState('store');
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  // Auth session (kept in memory only)
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const [allProducts, setAllProducts] = useState([]);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [viewedIds, setViewedIds] = useState([]);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  const refreshAllProducts = useCallback(async () => {
    const res = await api.getProducts();
    setAllProducts(res.products);
  }, []);

  const fetchFilteredCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await api.getProducts({
        search: search.trim() || undefined,
        category,
        inStock: inStockOnly,
        sort,
      });
      setCatalogProducts(res.products);
    } catch (err) {
      setCatalogError(err.message);
    } finally {
      setCatalogLoading(false);
    }
  }, [search, category, inStockOnly, sort]);

  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => {});
    refreshAllProducts().catch(() => {});
  }, [refreshAllProducts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchFilteredCatalog();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchFilteredCatalog]);

  function handleNavigate(nextView, sectionId) {
    setView(nextView);
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleSelectProduct(product) {
    setSelectedProduct(product);
    setViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 8));
  }

  function handleAddToCart(product, variant, quantity = 1) {
    if (product.stock <= 0) {
      showToast(`${product.name} is currently out of stock.`);
      return;
    }
    const chosenVariant = variant || product.variants[0] || 'Standard';
    setCart((prev) => {
      const otherVariantsQty = prev
        .filter((item) => item.productId === product.id && item.variant !== chosenVariant)
        .reduce((sum, item) => sum + item.quantity, 0);
      const maxForThisVariant = Math.max(0, product.stock - otherVariantsQty);
      if (maxForThisVariant <= 0) {
        return prev;
      }
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variant === chosenVariant
      );
      if (idx >= 0) {
        const nextQty = Math.min(maxForThisVariant, prev[idx].quantity + quantity);
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: nextQty };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          price: product.price,
          quantity: Math.min(maxForThisVariant, quantity),
          variant: chosenVariant,
          imageUrl: product.imageUrl,
          illustrationKey: product.illustrationKey,
        },
      ];
    });
    showToast(`Added ${product.name} to cart`);
  }

  function handleBuyNow(product, variant, quantity = 1) {
    if (product.stock <= 0) return;
    handleAddToCart(product, variant, quantity);
    setCartOpen(true);
  }

  function handleUpdateQty(productId, variant, delta) {
    const product = allProducts.find((p) => p.id === productId);
    setCart((prev) => {
      const otherVariantsQty = prev
        .filter((item) => item.productId === productId && item.variant !== variant)
        .reduce((sum, item) => sum + item.quantity, 0);
      return prev
        .map((item) => {
          if (item.productId !== productId || item.variant !== variant) return item;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          if (product && otherVariantsQty + next > product.stock) return item;
          return { ...item, quantity: next };
        })
        .filter(Boolean);
    });
  }

  function handleRemoveItem(productId, variant) {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variant === variant))
    );
  }

  function handleOrderComplete(order) {
    setCart([]);
    refreshAllProducts().catch(() => {});
    fetchFilteredCatalog().catch(() => {});
    showToast(`Order ${order.orderNumber} confirmed`);
  }

  function handleAuthSuccess(nextToken, nextUser) {
    setToken(nextToken);
    setUser(nextUser);
    showToast(`Signed in as ${nextUser.name}`);
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    showToast('Signed out');
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartProductIds = Array.from(new Set(cart.map((c) => c.productId)));

  return (
    <div className="min-h-screen flex flex-col bg-[#EAEDED] text-[#0F1111]">
      <Header
        activeView={view}
        category={category}
        search={search}
        onSearchChange={setSearch}
        onCategorySelect={(cat) => setCategory(cat)}
        onSearchSubmit={() => handleNavigate('store', 'catalog')}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        inStockOnly={inStockOnly}
        onToggleInStock={() => setInStockOnly((v) => !v)}
        onSortTopRated={() => setSort('rating_desc')}
      />

      <main className="flex-1">
        {view === 'store' && (
          <>
            <section className="relative bg-[#131921] overflow-hidden">
              <div className="max-w-[1400px] mx-auto relative min-h-[260px] md:min-h-[340px] flex items-center">
                <img
                  src={HERO_IMAGE}
                  alt="Morrow home and desk collection banner"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#131921]/95 via-[#131921]/70 to-transparent" />
                <div className="relative z-10 px-5 md:px-10 py-10 md:py-14 max-w-xl text-white">
                  <p className="text-xs font-semibold text-[#FBBF24] mb-2">
                    Up to 20% off workspace &amp; audio essentials
                  </p>
                  <h1 className="text-3xl md:text-5xl font-bold leading-tight tracking-tight mb-3">
                    Upgrade your desk and living space.
                  </h1>
                  <p className="text-sm md:text-base text-[#E2E8F0] mb-6 leading-relaxed">
                    Free delivery on orders over ₹10,000. Verified ratings, fast dispatch, and AI-powered pairing suggestions.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleNavigate('store', 'catalog')}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] rounded-sm transition-colors cursor-pointer"
                    >
                      Shop Deals
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigate('store', 'ai-curator')}
                      className="px-5 py-2.5 text-sm font-semibold text-white border border-white/50 hover:bg-white/10 rounded-sm transition-colors cursor-pointer"
                    >
                      Ask AI Assistant
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="max-w-[1400px] mx-auto px-4 md:px-6 -mt-6 md:-mt-10 relative z-20 mb-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {GATEWAY_CARDS.map((card) => (
                  <button
                    key={card.category}
                    type="button"
                    onClick={() => {
                      setCategory(card.category);
                      handleNavigate('store', 'catalog');
                    }}
                    className="group bg-white border border-[#D5D9D9] rounded-md p-4 text-left hover:shadow-md transition-shadow cursor-pointer flex flex-col"
                  >
                    <h2 className="text-sm md:text-base font-bold text-[#0F1111] mb-2">
                      {card.title}
                    </h2>
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#F4F5F6] mb-2.5">
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <p className="text-xs text-[#565959] mb-1">{card.subtitle}</p>
                    <span className="text-xs font-semibold text-[#007185] group-hover:underline mt-auto">
                      Shop now
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section id="catalog" className="max-w-[1400px] mx-auto px-4 md:px-6 pb-8">
              <div className="bg-white border border-[#D5D9D9] rounded-md p-4 md:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-5 border-b border-[#E5E7EB]">
                  <div>
                    <h2 className="text-xl md:text-2xl font-bold text-[#0F1111]">
                      {category === 'All' ? 'All Products' : `${category} Department`}
                    </h2>
                    <p className="text-xs text-[#565959] mt-0.5 tabular-nums">
                      {catalogLoading
                        ? 'Loading results...'
                        : `${catalogProducts.length} result${catalogProducts.length === 1 ? '' : 's'}${search.trim() ? ` for "${search.trim()}"` : ''}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 text-[#0F1111] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inStockOnly}
                        onChange={(e) => setInStockOnly(e.target.checked)}
                      />
                      In Stock Only
                    </label>
                    <select
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                      aria-label="Sort results"
                      className="px-3 py-1.5 bg-[#F0F2F2] border border-[#D5D9D9] rounded-sm text-[#0F1111] font-medium focus:border-[#D97706] focus:outline-none cursor-pointer"
                    >
                      <option value="featured">Sort by: Featured</option>
                      <option value="rating_desc">Sort by: Top Rated</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                      <option value="name_asc">Name: A to Z</option>
                    </select>
                  </div>
                </div>

                {catalogError && (
                  <div className="py-10 text-center">
                    <p className="text-sm text-[#B91C1C] mb-3">{catalogError}</p>
                    <button
                      type="button"
                      onClick={fetchFilteredCatalog}
                      className="px-4 py-2 text-xs font-semibold border border-[#D5D9D9] rounded-sm cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {!catalogError && catalogLoading && catalogProducts.length === 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[0, 1, 2, 3].map((idx) => (
                      <div key={idx} className="border border-[#E5E7EB] rounded-md p-3.5 space-y-3 animate-pulse">
                        <div className="aspect-[4/3] bg-[#EAEDED] rounded-sm" />
                        <div className="h-4 w-3/4 bg-[#EAEDED]" />
                        <div className="h-4 w-1/2 bg-[#EAEDED]" />
                      </div>
                    ))}
                  </div>
                )}

                {!catalogError && !catalogLoading && catalogProducts.length === 0 && (
                  <div className="py-14 text-center">
                    <p className="text-base font-bold text-[#0F1111] mb-1">
                      No matching products found
                    </p>
                    <p className="text-sm text-[#565959] mb-4">
                      Try clearing your search or switching departments.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setCategory('All');
                        setInStockOnly(false);
                      }}
                      className="px-5 py-2 text-xs font-semibold text-[#0F1111] bg-[#FFD814] border border-[#FCD200] rounded-full cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}

                {!catalogError && catalogProducts.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {catalogProducts.map((product) => {
                      const outOfStock = product.stock === 0;
                      const lowStock =
                        product.stock > 0 && product.stock <= product.lowStockThreshold;
                      const { mrp, percent: offPct } = getDiscountInfo(product.price, product.mrp);

                      return (
                        <article
                          key={product.id}
                          className="group border border-[#E5E7EB] hover:border-[#C7CCCC] hover:shadow-md rounded-md p-3.5 bg-white flex flex-col transition-all duration-150"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectProduct(product)}
                            className="aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#F4F5F6] mb-3 cursor-pointer"
                          >
                            <ProductVisual product={product} />
                          </button>

                          <p className="text-[11px] font-medium text-[#565959] mb-1">
                            {product.category} · {product.material}
                          </p>

                          <button
                            type="button"
                            onClick={() => handleSelectProduct(product)}
                            className="text-left text-sm font-semibold text-[#0F1111] group-hover:text-[#007185] line-clamp-2 leading-snug mb-1.5 cursor-pointer"
                          >
                            {product.name}
                          </button>

                          <div className="mb-2">
                            <StarRating
                              rating={product.rating}
                              reviewCount={product.reviewCount}
                            />
                          </div>

                          <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 mb-1">
                            <span className="text-xl font-bold text-[#0F1111] tabular-nums">
                              {formatINR(product.price)}
                            </span>
                            {mrp && (
                              <>
                                <span className="text-xs text-[#565959] line-through tabular-nums">
                                  {formatINR(mrp)}
                                </span>
                                <span className="text-xs font-semibold text-[#047857] tabular-nums">
                                  {offPct}% off
                                </span>
                              </>
                            )}
                          </div>

                          <div className="text-xs mb-3 flex-1">
                            {outOfStock ? (
                              <span className="font-semibold text-[#B91C1C]">Out of stock</span>
                            ) : lowStock ? (
                              <span className="font-medium text-[#B45309] tabular-nums">
                                Only {product.stock} left — order soon
                              </span>
                            ) : (
                              <span className="text-[#047857]">
                                FREE delivery over ₹10,000
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2 mt-auto">
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleAddToCart(product)}
                              className="py-2 text-xs font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-40 rounded-full transition-colors cursor-pointer"
                            >
                              Add to Cart
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleBuyNow(product)}
                              className="py-2 text-xs font-semibold text-[#0F1111] bg-[#FFA41C] hover:bg-[#FA8900] border border-[#FF8F00] disabled:opacity-40 rounded-full transition-colors cursor-pointer"
                            >
                              Buy Now
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <RecommendationSection
              cartProductIds={cartProductIds}
              viewedProductIds={viewedIds}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={(product) => handleAddToCart(product)}
            />
          </>
        )}

        {view === 'account' && (
          <AccountView
            user={user}
            token={token}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onOpenAdmin={() => handleNavigate('admin')}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            user={user}
            token={token}
            products={allProducts}
            onAuthSuccess={handleAuthSuccess}
            onRefreshCatalog={async () => {
              await Promise.all([refreshAllProducts(), fetchFilteredCatalog()]);
            }}
          />
        )}
      </main>

      <footer className="mt-6">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="w-full py-3 bg-[#37475A] hover:bg-[#44566C] text-white text-xs font-semibold cursor-pointer"
        >
          Back to top
        </button>
        <div className="bg-[#232F3E] text-[#E2E8F0]">
          <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold text-white">Morrow</span>
              <span className="text-[#CBD5E1]">
                Built with MongoDB, Express.js, React.js &amp; Node.js
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => handleNavigate('store', 'catalog')}
                className="hover:text-white cursor-pointer"
              >
                Catalog
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('store', 'ai-curator')}
                className="hover:text-white cursor-pointer"
              >
                AI Recommendations
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('account')}
                className="hover:text-white cursor-pointer"
              >
                Your Orders
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:text-white cursor-pointer"
              >
                Admin Console
              </button>
              <span>© {new Date().getFullYear()} Morrow</span>
            </div>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        cartProductIds={cartProductIds}
        viewedProductIds={viewedIds}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onSelectProduct={handleSelectProduct}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        config={config}
        user={user}
        token={token}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderComplete={handleOrderComplete}
        onOpenAccount={() => handleNavigate('account')}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-semibold text-white bg-[#131921] border border-[#F59E0B] rounded-sm shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
