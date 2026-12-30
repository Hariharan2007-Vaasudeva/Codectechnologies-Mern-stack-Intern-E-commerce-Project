import { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Package,
  ShoppingBag,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { formatINR } from '../lib/currency.js';
import { PasswordInput } from './PasswordInput.jsx';

const CATEGORIES = ['Audio', 'Lighting', 'Desk', 'Living'];
const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Desk',
  price: '4999',
  mrp: '6499',
  stock: '10',
  lowStockThreshold: '5',
  material: 'Anodized Aluminum',
  summary: '',
  variants: 'Matte Black, Silver',
  featured: false,
};

export function AdminDashboard({
  user,
  token,
  products,
  onAuthSuccess,
  onRefreshCatalog,
}) {
  const [adminStatus, setAdminStatus] = useState(null);
  const [authMode, setAuthMode] = useState('claim');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authPasscode, setAuthPasscode] = useState('');
  const [authError, setAuthError] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dataError, setDataError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState(null);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen]);

  const isAdmin = Boolean(user?.role === 'admin' && token);

  useEffect(() => {
    api
      .getAdminStatus()
      .then((status) => {
        setAdminStatus(status);
        setAuthMode(status.hasAdmin && !status.passcodeConfigured ? 'login' : 'claim');
      })
      .catch(() => setAdminStatus({ hasAdmin: true, passcodeConfigured: false }));
  }, [user?.role]);

  async function loadAdminData() {
    if (!token || user?.role !== 'admin') return;
    setDataError(null);
    try {
      const [ovRes, ordRes] = await Promise.all([
        api.getAdminOverview(token),
        api.getAdminOrders(token),
      ]);
      setOverview(ovRes.overview);
      setOrders(ordRes.orders);
    } catch (err) {
      setDataError(err.message);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    }
  }, [isAdmin, token]);

  async function handleAdminAuth(e) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (authMode === 'claim') {
        const res = await api.claimAdmin(
          {
            name: authName || 'Store Admin',
            email: authEmail,
            password: authPassword,
            passcode: authPasscode || undefined,
          },
          token
        );
        onAuthSuccess(res.token, res.user);
      } else {
        const res = await api.login({ email: authEmail, password: authPassword });
        if (res.user.role !== 'admin') {
          throw new Error('This account does not have admin permissions.');
        }
        onAuthSuccess(res.token, res.user);
      }
      setAuthPassword('');
      setAuthPasscode('');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function openAddProduct() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalError(null);
    setModalOpen(true);
  }

  function openEditProduct(product) {
    setEditingId(product.id);
    setModalError(null);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: String(product.price),
      mrp: String(product.mrp || Math.round(product.price * 1.15)),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      material: product.material,
      summary: product.summary,
      variants: product.variants.join(', '),
      featured: product.featured,
    });
    setModalOpen(true);
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setDataError(null);
    setModalError(null);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        category: form.category,
        price: Number(form.price),
        mrp: Number(form.mrp),
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold),
        material: form.material.trim(),
        summary: form.summary.trim(),
        description: form.summary.trim(),
        variants: form.variants
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        featured: form.featured,
      };
      if (editingId) {
        await api.updateProduct(editingId, payload, token);
      } else {
        await api.createProduct(payload, token);
      }
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setModalOpen(false);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustStock(product, delta) {
    if (!token) return;
    const nextStock = Math.max(0, product.stock + delta);
    try {
      await api.updateProduct(product.id, { stock: nextStock }, token);
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setDataError(err.message);
    }
  }

  async function handleDeleteProduct(product) {
    if (!token) return;
    try {
      await api.deleteProduct(product.id, token);
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setDataError(err.message);
    }
  }

  async function handleOrderStatus(orderId, status) {
    if (!token) return;
    try {
      await api.updateOrderStatus(orderId, status, token);
      await loadAdminData();
    } catch (err) {
      setDataError(err.message);
    }
  }

  if (!isAdmin) {
    const canClaim = !adminStatus?.hasAdmin || Boolean(adminStatus?.passcodeConfigured);
    return (
      <section className="max-w-[1400px] mx-auto px-4 py-12 md:py-16">
        <div className="max-w-[440px] mx-auto bg-white border border-[#D5D9D9] rounded-md p-6 shadow-xs">
          <p className="text-xs font-semibold text-[#007185] mb-1">Seller &amp; Inventory Console</p>
          <h1 className="text-2xl font-bold text-[#0F1111] mb-2">
            {!adminStatus?.hasAdmin ? 'Set up admin access' : 'Admin sign in'}
          </h1>
          <p className="text-sm text-[#565959] mb-5">
            {!adminStatus?.hasAdmin
              ? 'No admin account has been created yet. Set up your administrator password to manage inventory and orders.'
              : 'Sign in with an administrator account to manage inventory, SKUs, and fulfillment.'}
          </p>

          {canClaim && adminStatus?.hasAdmin && (
            <div className="inline-flex p-1 bg-[#EAEDED] rounded-sm mb-5">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-[#0F1111] shadow-xs' : 'text-[#565959]'
                }`}
              >
                Admin sign in
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('claim')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer ${
                  authMode === 'claim' ? 'bg-white text-[#0F1111] shadow-xs' : 'text-[#565959]'
                }`}
              >
                Use passcode
              </button>
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="space-y-4">
            {authMode === 'claim' && (
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="adm-name">
                  Admin name
                </label>
                <input
                  id="adm-name"
                  required
                  type="text"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full px-3 py-2 text-sm border border-[#A6A6A6] rounded-sm focus:border-[#D97706] focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="adm-email">
                Email address
              </label>
              <input
                id="adm-email"
                required
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="admin@morrow.store"
                className="w-full px-3 py-2 text-sm border border-[#A6A6A6] rounded-sm focus:border-[#D97706] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="adm-pass">
                Password
              </label>
              <PasswordInput
                key={authMode}
                id="adm-pass"
                required
                minLength={8}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>
            {authMode === 'claim' && adminStatus?.passcodeConfigured && (
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="adm-code">
                  Admin passcode
                </label>
                <PasswordInput
                  id="adm-code"
                  required
                  label="passcode"
                  value={authPasscode}
                  onChange={(e) => setAuthPasscode(e.target.value)}
                />
              </div>
            )}

            {authError && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-sm">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {authLoading
                ? 'Verifying...'
                : authMode === 'claim'
                ? 'Claim admin account'
                : 'Sign in as admin'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const filteredProducts = products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.material.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const lowStockProducts = products.filter((p) => p.stock <= p.lowStockThreshold);

  return (
    <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 xl:col-span-2 bg-white border border-[#D5D9D9] rounded-md p-2.5 space-y-1">
          <p className="text-xs font-bold text-[#565959] px-3 py-1.5">Admin Console</p>
          {[
            { id: 'overview', label: 'Overview', Icon: LayoutGrid },
            { id: 'inventory', label: 'Inventory', Icon: Package },
            { id: 'orders', label: 'Orders', Icon: ShoppingBag },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-sm cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#232F3E] text-white'
                  : 'text-[#0F1111] hover:bg-[#EAEDED]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9 xl:col-span-10 space-y-5 min-w-0">
          <div className="bg-white border border-[#D5D9D9] rounded-md px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#565959]">
                Admin / {tab === 'overview' ? 'Overview' : tab === 'inventory' ? 'Inventory' : 'Orders'}
              </p>
              <h1 className="text-xl md:text-2xl font-bold text-[#0F1111]">
                {tab === 'overview'
                  ? 'Store Overview'
                  : tab === 'inventory'
                  ? 'Inventory Management'
                  : 'Order Fulfillment'}
              </h1>
            </div>
            <button
              type="button"
              onClick={openAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>

          {dataError && (
            <div className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 rounded-sm">
              {dataError}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-white border border-[#D5D9D9] rounded-md">
                  <p className="text-xs text-[#565959] mb-1">Total Revenue</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F1111]">
                    {formatINR(overview?.totalRevenue || 0)}
                  </p>
                </div>
                <div className="p-4 bg-white border border-[#D5D9D9] rounded-md">
                  <p className="text-xs text-[#565959] mb-1">Orders</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F1111]">
                    {overview?.orderCount ?? orders.length}
                  </p>
                </div>
                <div className="p-4 bg-white border border-[#D5D9D9] rounded-md">
                  <p className="text-xs text-[#565959] mb-1">Active SKUs</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F1111]">
                    {overview?.productCount ?? products.length}
                  </p>
                </div>
                <div className="p-4 bg-white border border-[#D5D9D9] rounded-md">
                  <p className="text-xs text-[#565959] mb-1">Low / Out of Stock</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#B45309]">
                    {(overview?.lowStockCount || 0) + (overview?.outOfStockCount || 0)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-[#D5D9D9] rounded-md overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#D5D9D9] bg-[#F7F8F8] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F1111]">Stock Alerts</h2>
                    <button
                      type="button"
                      onClick={() => setTab('inventory')}
                      className="text-xs font-medium text-[#007185] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {lowStockProducts.length === 0 ? (
                    <p className="px-5 py-8 text-sm text-[#565959]">All SKUs are healthy.</p>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB]">
                      {lowStockProducts.map((p) => (
                        <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F1111] truncate">{p.name}</p>
                            <p className="text-xs font-mono text-[#565959]">{p.sku}</p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-xs font-semibold tabular-nums ${
                                p.stock === 0 ? 'text-[#B91C1C]' : 'text-[#B45309]'
                              }`}
                            >
                              {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(p, 5)}
                              className="px-2.5 py-1 text-xs font-semibold border border-[#D5D9D9] rounded-sm hover:bg-[#F7F8F8] cursor-pointer"
                            >
                              +5
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#D5D9D9] rounded-md p-5">
                  <h2 className="text-sm font-bold text-[#0F1111] mb-3">Connected Stack</h2>
                  <dl className="divide-y divide-[#E5E7EB] text-sm">
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#565959]">Database</dt>
                      <dd className="font-semibold text-[#0F1111]">
                        {overview?.databaseMode === 'mongodb'
                          ? 'MongoDB (Mongoose)'
                          : 'Persistent local store'}
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#565959]">Backend</dt>
                      <dd className="font-semibold text-[#0F1111]">Node.js + Express.js</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#565959]">Frontend</dt>
                      <dd className="font-semibold text-[#0F1111]">React.js (JavaScript)</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#565959]">Payments</dt>
                      <dd className="font-semibold text-[#0F1111]">
                        UPI, Card &amp; COD (no API key required)
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#D5D9D9] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-[#565959] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, SKU, or material..."
                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#EAEDED] rounded-sm">
                  {['All', ...CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap ${
                        categoryFilter === cat
                          ? 'bg-white text-[#0F1111] shadow-xs'
                          : 'text-[#565959] hover:text-[#0F1111]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto bg-white border border-[#D5D9D9] rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-[#F7F8F8] border-b border-[#D5D9D9] text-xs text-[#565959]">
                    <tr>
                      <th className="text-left font-semibold px-4 py-3">Product</th>
                      <th className="text-left font-semibold px-4 py-3">SKU</th>
                      <th className="text-left font-semibold px-4 py-3">Category</th>
                      <th className="text-right font-semibold px-4 py-3">Price</th>
                      <th className="text-right font-semibold px-4 py-3">Stock</th>
                      <th className="text-left font-semibold px-4 py-3">State</th>
                      <th className="text-right font-semibold px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7F8F8]">
                        <td className="px-4 py-3 font-medium text-[#0F1111] whitespace-nowrap">
                          {p.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#565959] whitespace-nowrap">
                          {p.sku}
                        </td>
                        <td className="px-4 py-3 text-[#565959] whitespace-nowrap">{p.category}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0F1111]">
                          {formatINR(p.price)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(p, -1)}
                              className="w-6 h-6 border border-[#D5D9D9] rounded-sm text-xs hover:bg-[#EAEDED] cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center font-mono tabular-nums">{p.stock}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(p, 1)}
                              className="w-6 h-6 border border-[#D5D9D9] rounded-sm text-xs hover:bg-[#EAEDED] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap font-semibold">
                          {p.stock === 0 ? (
                            <span className="text-[#B91C1C]">Out of stock</span>
                          ) : p.stock <= p.lowStockThreshold ? (
                            <span className="text-[#B45309]">Low stock</span>
                          ) : (
                            <span className="text-[#047857]">Healthy</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 text-[#565959] hover:text-[#007185] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 text-[#565959] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="bg-white border border-[#D5D9D9] rounded-md overflow-hidden">
              {orders.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-sm font-bold text-[#0F1111] mb-1">No orders recorded yet</p>
                  <p className="text-xs text-[#565959]">
                    Completed checkouts will appear here for fulfillment tracking.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F8F8] border-b border-[#D5D9D9] text-xs text-[#565959]">
                      <tr>
                        <th className="text-left font-semibold px-4 py-3">Order</th>
                        <th className="text-left font-semibold px-4 py-3">Customer</th>
                        <th className="text-left font-semibold px-4 py-3">Items</th>
                        <th className="text-left font-semibold px-4 py-3">Payment</th>
                        <th className="text-right font-semibold px-4 py-3">Total</th>
                        <th className="text-left font-semibold px-4 py-3">Fulfillment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {orders.map((order) => (
                        <tr key={order.id} className="hover:bg-[#F7F8F8]">
                          <td className="px-4 py-3 font-mono tabular-nums text-[#007185] font-semibold">
                            {order.orderNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-[#0F1111] font-medium">
                              {order.shippingAddress.fullName}
                            </p>
                            <p className="text-xs text-[#565959]">{order.customerEmail}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#565959]">
                            {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                          </td>
                          <td className="px-4 py-3 text-xs text-[#565959]">
                            {order.paymentStatus === 'pending_cod'
                              ? 'COD'
                              : order.paymentMethod === 'upi_demo'
                              ? 'UPI (Demo)'
                              : 'Card (Demo)'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#0F1111]">
                            {formatINR(order.total)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={order.status}
                              onChange={(e) => handleOrderStatus(order.id, e.target.value)}
                              className="px-2.5 py-1.5 text-xs bg-white border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-[540px] bg-white border border-[#D5D9D9] rounded-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#F7F8F8] border-b border-[#D5D9D9]">
              <h2 className="text-lg font-bold text-[#0F1111]">
                {editingId ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#565959] hover:text-[#0F1111] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">SKU</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="MRW-DSK-010"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm border border-[#D5D9D9] rounded-sm bg-white focus:border-[#D97706] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Price (₹)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Stock</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">Material</label>
                  <input
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1111] mb-1">
                    Variants (comma-separated)
                  </label>
                  <input
                    value={form.variants}
                    onChange={(e) => setForm({ ...form, variants: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1">Summary</label>
                <textarea
                  required
                  rows={2}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#0F1111] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Feature in storefront deals
              </label>

              {modalError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-sm">
                  {modalError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D5D9D9] rounded-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-60 rounded-sm cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
