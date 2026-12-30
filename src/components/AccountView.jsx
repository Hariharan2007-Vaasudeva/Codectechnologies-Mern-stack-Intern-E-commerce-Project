import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatINR } from '../lib/currency.js';
import { PasswordInput } from './PasswordInput.jsx';

export function AccountView({ user, token, onAuthSuccess, onLogout, onOpenAdmin }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    api
      .getMyOrders(token)
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password });
      onAuthSuccess(res.token, res.user);
      setPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!user || !token) {
    return (
      <section className="max-w-[1400px] mx-auto px-4 py-12 md:py-16">
        <div className="max-w-[400px] mx-auto bg-white border border-[#D5D9D9] rounded-md p-6 shadow-xs">
          <h1 className="text-2xl font-bold text-[#0F1111] mb-4">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="acct-name">
                  Your name
                </label>
                <input
                  id="acct-name"
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#A6A6A6] rounded-sm focus:border-[#D97706] focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="acct-email">
                Email
              </label>
              <input
                id="acct-email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#A6A6A6] rounded-sm focus:border-[#D97706] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F1111] mb-1" htmlFor="acct-password">
                Password
              </label>
              <PasswordInput
                key={mode}
                id="acct-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : ''}
              />
            </div>

            {error && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-sm">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create your Morrow account'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E5E7EB] text-center space-y-3">
            <p className="text-xs text-[#565959]">
              {mode === 'login' ? 'New to Morrow?' : 'Already have an account?'}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
              }}
              className="w-full py-2 text-xs font-semibold text-[#0F1111] bg-[#F0F2F2] hover:bg-[#E3E6E6] border border-[#D5D9D9] rounded-md cursor-pointer"
            >
              {mode === 'login' ? 'Create your Morrow account' : 'Sign in instead'}
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-xs text-[#007185] hover:underline cursor-pointer"
            >
              Go to Admin / Seller Console
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1400px] mx-auto px-4 md:px-6 py-8">
      <div className="bg-white border border-[#D5D9D9] rounded-md p-5 md:p-6 flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#007185] font-semibold">
            {user.role === 'admin' ? 'Administrator Account' : 'Customer Account'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F1111] mt-0.5">{user.name}</h1>
          <p className="text-sm text-[#565959]">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-xs font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-sm cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0F1111] border border-[#D5D9D9] hover:bg-[#F7F8F8] rounded-sm cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#D5D9D9] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#D5D9D9] bg-[#F7F8F8]">
          <h2 className="text-base font-bold text-[#0F1111]">Your Orders</h2>
        </div>

        {ordersLoading ? (
          <div className="p-5 space-y-2 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 bg-[#EAEDED] rounded-sm" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="py-12 px-5 text-center">
            <p className="text-sm font-bold text-[#0F1111] mb-1">No orders placed yet</p>
            <p className="text-xs text-[#565959]">
              Orders placed while signed in appear here with live fulfillment updates.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[#D5D9D9] text-xs text-[#565959] bg-[#F7F8F8]">
                <tr>
                  <th className="text-left font-semibold px-4 py-3">Order #</th>
                  <th className="text-left font-semibold px-4 py-3">Date</th>
                  <th className="text-left font-semibold px-4 py-3">Items</th>
                  <th className="text-left font-semibold px-4 py-3">Status</th>
                  <th className="text-right font-semibold px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F8F8]">
                    <td className="px-4 py-3 font-mono tabular-nums text-[#007185] font-medium">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-[#565959] tabular-nums">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-[#0F1111]">
                      {order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#047857]">{order.status}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#0F1111]">
                      {formatINR(order.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
