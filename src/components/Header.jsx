import { Search, ShoppingCart, MapPin, User } from 'lucide-react';

const DEPARTMENTS = ['All', 'Audio', 'Lighting', 'Desk', 'Living'];

export function Header({
  activeView,
  category,
  search,
  onSearchChange,
  onCategorySelect,
  onSearchSubmit,
  onNavigate,
  cartCount,
  onOpenCart,
  user,
  onToggleInStock,
  inStockOnly,
  onSortTopRated,
}) {
  return (
    <header className="sticky top-0 z-30 shadow-sm">
      <div className="bg-[#131921] text-white">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 h-16 flex items-center gap-3 md:gap-5">
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="text-xl md:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
          >
            Morrow
          </button>

          <button
            type="button"
            onClick={() => onNavigate('store', 'catalog')}
            className="hidden xl:flex items-center gap-1.5 text-left px-2 py-1 rounded-sm hover:outline hover:outline-1 hover:outline-white/40 shrink-0 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <span className="leading-tight">
              <span className="block text-[11px] text-[#CBD5E1]">Free delivery over</span>
              <span className="block text-xs font-bold tabular-nums text-white">₹10,000</span>
            </span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex-1 flex items-stretch h-10 rounded-md overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#F59E0B] min-w-0"
          >
            <label htmlFor="market-cat" className="sr-only">
              Category
            </label>
            <select
              id="market-cat"
              value={category}
              onChange={(e) => onCategorySelect(e.target.value)}
              className="hidden sm:block px-2.5 bg-[#E6E6E6] hover:bg-[#DADADA] text-[#0F1111] text-xs font-medium border-r border-[#CDCDCD] focus:outline-none cursor-pointer shrink-0"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search speakers, lamps, keyboards, stoneware..."
              aria-label="Search products"
              className="flex-1 min-w-0 px-3.5 text-sm text-[#0F1111] placeholder:text-[#565959] bg-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search catalog"
              className="px-4 bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-5 h-5" strokeWidth={2.2} />
            </button>
          </form>

          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className={`hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-sm text-left hover:outline hover:outline-1 hover:outline-white/40 cursor-pointer whitespace-nowrap ${
                activeView === 'account' ? 'outline outline-1 outline-[#F59E0B]' : ''
              }`}
            >
              <User className="w-4 h-4 text-[#E2E8F0] shrink-0" />
              <span className="leading-tight">
                <span className="block text-[11px] text-[#CBD5E1]">
                  {user ? `Hello, ${user.name.split(' ')[0]}` : 'Hello, sign in'}
                </span>
                <span className="block text-xs font-bold text-white">Account &amp; Orders</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`hidden sm:flex flex-col px-2.5 py-1.5 rounded-sm text-left hover:outline hover:outline-1 hover:outline-white/40 cursor-pointer whitespace-nowrap leading-tight ${
                activeView === 'admin' ? 'outline outline-1 outline-[#F59E0B]' : ''
              }`}
            >
              <span className="text-[11px] text-[#CBD5E1]">Inventory</span>
              <span className="text-xs font-bold text-white">Admin</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping cart with ${cartCount} items`}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-sm hover:outline hover:outline-1 hover:outline-white/40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="relative inline-flex items-center">
                <ShoppingCart className="w-6 h-6 text-white" strokeWidth={1.9} />
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F59E0B] text-[#111827] text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              </span>
              <span className="hidden lg:inline text-sm font-bold text-white ml-1">Cart</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-[#232F3E] text-white border-t border-white/10">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 h-10 flex items-center gap-5 overflow-x-auto text-xs font-medium">
          {DEPARTMENTS.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => {
                onCategorySelect(dept);
                onNavigate('store', 'catalog');
              }}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors ${
                activeView === 'store' && category === dept
                  ? 'text-[#FBBF24] font-semibold'
                  : 'text-[#E2E8F0] hover:text-white'
              }`}
            >
              {dept === 'All' ? 'All Products' : dept}
            </button>
          ))}
          <span className="text-white/25 select-none">|</span>
          <button
            type="button"
            onClick={() => {
              onToggleInStock();
              onNavigate('store', 'catalog');
            }}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors ${
              inStockOnly ? 'text-[#FBBF24] font-semibold' : 'text-[#E2E8F0] hover:text-white'
            }`}
          >
            In Stock Only
          </button>
          <button
            type="button"
            onClick={() => {
              onSortTopRated();
              onNavigate('store', 'catalog');
            }}
            className="whitespace-nowrap shrink-0 py-1 text-[#E2E8F0] hover:text-white cursor-pointer"
          >
            Top Rated
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'ai-curator')}
            className="whitespace-nowrap shrink-0 py-1 text-[#FBBF24] hover:text-[#FCD34D] font-semibold cursor-pointer"
          >
            AI Recommendations
          </button>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="md:hidden whitespace-nowrap shrink-0 py-1 text-[#E2E8F0] hover:text-white cursor-pointer"
          >
            {user ? 'Account' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="sm:hidden whitespace-nowrap shrink-0 py-1 text-[#E2E8F0] hover:text-white cursor-pointer"
          >
            Admin
          </button>
        </div>
      </div>
    </header>
  );
}
