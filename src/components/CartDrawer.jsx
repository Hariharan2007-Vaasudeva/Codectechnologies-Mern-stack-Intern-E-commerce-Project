import { useEffect, useState } from 'react';
import { X, Minus, Plus, Trash2, CheckCircle2, CreditCard, Truck } from 'lucide-react';
import { api } from '../lib/api.js';
import { ProductVisual } from './ProductVisual.jsx';
import { formatINR } from '../lib/currency.js';

const PAYMENT_LABELS = {
  cash_on_delivery: 'Cash on Delivery',
  upi_demo: 'UPI (Demo verified)',
  card_demo: 'Card (Demo verified)',
};

export function CartDrawer({
  open,
  items,
  config,
  user,
  token,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderComplete,
  onOpenAccount,
}) {
  const [step, setStep] = useState('cart');
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery');
  const [address, setAddress] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '',
    street: '',
    city: '',
    postalCode: '',
    country: 'India',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  function resetAndClose() {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    setError(null);
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') resetAndClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, step, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= config.freeShippingThreshold ? 0 : config.flatShippingFee;
  const tax = Number((subtotal * config.taxRate).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));
  const remainingForFreeShipping = Math.max(0, config.freeShippingThreshold - subtotal);

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payloadItems = items.map((i) => ({
        productId: i.productId,
        variant: i.variant,
        quantity: i.quantity,
      }));

      const { order } = await api.createOrder(
        {
          items: payloadItems,
          shippingAddress: {
            ...address,
            fullName: address.fullName || user?.name || '',
            email: address.email || user?.email || '',
          },
          paymentMethod,
        },
        token
      );

      setConfirmedOrder(order);
      setStep('confirmed');
      onOrderComplete(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={resetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <aside
        className="w-full max-w-[460px] h-full bg-[#EAEDED] border-l border-[#D5D9D9] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#131921] text-white">
          <h2 className="text-lg font-bold">
            {step === 'cart'
              ? `Shopping Cart (${items.reduce((s, i) => s + i.quantity, 0)})`
              : step === 'checkout'
              ? 'Secure Checkout'
              : 'Order Confirmed'}
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close cart"
            className="p-1.5 -mr-1 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {items.length === 0 ? (
                <div className="bg-white border border-[#D5D9D9] rounded-md py-16 px-6 text-center">
                  <p className="text-base font-bold text-[#0F1111] mb-2">Your Cart is empty</p>
                  <p className="text-sm text-[#565959] mb-5">
                    Add products from the catalog or AI Recommendations to get started.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-6 py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-full cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <>
                  <div className="bg-white border border-[#D5D9D9] rounded-md px-4 py-3 text-xs">
                    {remainingForFreeShipping > 0 ? (
                      <p className="text-[#0F1111] tabular-nums">
                        Add <span className="font-bold">{formatINR(remainingForFreeShipping)}</span> more to qualify for{' '}
                        <span className="font-semibold text-[#047857]">FREE Delivery</span>.
                      </p>
                    ) : (
                      <p className="font-semibold text-[#047857]">
                        Your order qualifies for FREE Delivery.
                      </p>
                    )}
                  </div>

                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.variant}`}
                      className="bg-white border border-[#D5D9D9] rounded-md p-3.5 flex gap-3.5"
                    >
                      <div className="w-20 aspect-[4/3] shrink-0 rounded-sm overflow-hidden bg-[#F4F5F6]">
                        <ProductVisual
                          product={{
                            name: item.name,
                            imageUrl: item.imageUrl,
                            illustrationKey: item.illustrationKey,
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0F1111] line-clamp-2 leading-snug">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#565959] mt-0.5">{item.variant}</p>
                          </div>
                          <p className="text-sm font-bold tabular-nums text-[#0F1111] shrink-0">
                            {formatINR(item.price * item.quantity)}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#D5D9D9] bg-[#F0F2F2] rounded-sm">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variant, -1)}
                              aria-label={`Decrease quantity for ${item.name}`}
                              className="px-2 py-1 hover:bg-[#E3E6E6] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums bg-white py-1">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variant, 1)}
                              aria-label={`Increase quantity for ${item.name}`}
                              className="px-2 py-1 hover:bg-[#E3E6E6] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId, item.variant)}
                            aria-label={`Remove ${item.name}`}
                            className="inline-flex items-center gap-1 text-xs text-[#007185] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[#D5D9D9] bg-white px-5 py-4 space-y-2">
                <div className="flex justify-between text-xs text-[#565959]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#0F1111]">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#565959]">
                  <span>Delivery</span>
                  <span className="font-mono tabular-nums text-[#047857] font-semibold">
                    {shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#565959]">
                  <span>Estimated tax</span>
                  <span className="font-mono tabular-nums text-[#0F1111]">{formatINR(tax)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#0F1111] pt-2 border-t border-[#E5E7EB]">
                  <span>Order Total</span>
                  <span className="tabular-nums">{formatINR(total)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddress((prev) => ({
                      ...prev,
                      fullName: prev.fullName || user?.name || '',
                      email: prev.email || user?.email || '',
                    }));
                    setStep('checkout');
                  }}
                  className="w-full py-2.5 mt-2 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-full transition-colors cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </>
        )}

        {step === 'checkout' && (
          <form onSubmit={handleCheckoutSubmit} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!user && (
                <div className="bg-white border border-[#D5D9D9] rounded-md px-4 py-2.5 flex items-center justify-between text-xs text-[#565959]">
                  <span>Guest checkout</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAccount();
                    }}
                    className="text-[#007185] font-semibold hover:underline cursor-pointer"
                  >
                    Sign in to track orders
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#D5D9D9] rounded-md p-4 space-y-3">
                <p className="text-sm font-bold text-[#0F1111]">1. Delivery address</p>
                <input
                  required
                  type="text"
                  placeholder="Full name"
                  value={address.fullName}
                  onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    type="email"
                    placeholder="Email address"
                    value={address.email}
                    onChange={(e) => setAddress({ ...address, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="Phone number"
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <input
                  required
                  type="text"
                  placeholder="Street address"
                  value={address.street}
                  onChange={(e) => setAddress({ ...address, street: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    placeholder="City"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                  <input
                    required
                    type="text"
                    placeholder="Postal code"
                    value={address.postalCode}
                    onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                  />
                </div>
                <input
                  required
                  type="text"
                  placeholder="Country"
                  value={address.country}
                  onChange={(e) => setAddress({ ...address, country: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D5D9D9] rounded-sm focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div className="bg-white border border-[#D5D9D9] rounded-md p-4 space-y-2.5">
                <p className="text-sm font-bold text-[#0F1111]">2. Payment method</p>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash_on_delivery')}
                  className={`w-full text-left p-3 border rounded-sm flex items-start gap-3 cursor-pointer ${
                    paymentMethod === 'cash_on_delivery'
                      ? 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#D5D9D9] bg-white'
                  }`}
                >
                  <Truck className="w-4 h-4 mt-0.5 text-[#0F1111] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#0F1111]">Cash on Delivery (COD)</p>
                    <p className="text-[11px] text-[#565959] mt-0.5">
                      Pay when your package arrives. Free shipping over {formatINR(config.freeShippingThreshold)}.
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi_demo')}
                  className={`w-full text-left p-3 border rounded-sm flex items-start gap-3 cursor-pointer ${
                    paymentMethod === 'upi_demo'
                      ? 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#D5D9D9] bg-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4 mt-0.5 text-[#0F1111] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#0F1111]">UPI (Google Pay / PhonePe / Paytm)</p>
                    <p className="text-[11px] text-[#565959] mt-0.5">
                      Instant order confirmation in demo checkout mode (no real charge).
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card_demo')}
                  className={`w-full text-left p-3 border rounded-sm flex items-start gap-3 cursor-pointer ${
                    paymentMethod === 'card_demo'
                      ? 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#D5D9D9] bg-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4 mt-0.5 text-[#0F1111] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#0F1111]">Credit / Debit Card</p>
                    <p className="text-[11px] text-[#565959] mt-0.5">
                      Simulated card confirmation in demo checkout mode (no real charge).
                    </p>
                  </div>
                </button>
              </div>

              {error && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-sm">
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-[#D5D9D9] bg-white px-5 py-4 space-y-2.5">
              <div className="flex justify-between text-base font-bold text-[#0F1111]">
                <span>Order Total</span>
                <span className="tabular-nums">{formatINR(total)}</span>
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-2.5 text-sm font-medium border border-[#D5D9D9] rounded-full hover:bg-[#F7F8F8] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFA41C] hover:bg-[#FA8900] border border-[#FF8F00] disabled:opacity-60 rounded-full cursor-pointer"
                >
                  {submitting ? 'Placing order...' : `Place Your Order · ${formatINR(total)}`}
                </button>
              </div>
            </div>
          </form>
        )}

        {step === 'confirmed' && confirmedOrder && (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="bg-white border border-[#D5D9D9] rounded-md p-5">
              <div className="flex items-start gap-3 mb-5">
                <CheckCircle2 className="w-6 h-6 text-[#047857] shrink-0 mt-0.5" />
                <div>
                  <p className="text-lg font-bold text-[#047857]">
                    Order placed, thank you!
                  </p>
                  <p className="text-xs text-[#565959] mt-1">
                    Order <span className="font-mono font-semibold text-[#0F1111]">{confirmedOrder.orderNumber}</span> confirmed for {confirmedOrder.shippingAddress.fullName}.
                  </p>
                </div>
              </div>

              <div className="border-t border-[#E5E7EB] pt-3 space-y-2 text-xs">
                {confirmedOrder.items.map((item) => (
                  <div key={`${item.productId}-${item.variant}`} className="flex justify-between gap-4">
                    <span className="text-[#0F1111]">
                      {item.name} ({item.variant}) × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums text-[#0F1111]">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-[#E5E7EB] space-y-1.5 text-xs">
                <div className="flex justify-between text-[#565959]">
                  <span>Payment</span>
                  <span className="font-medium text-[#0F1111]">
                    {PAYMENT_LABELS[confirmedOrder.paymentMethod] || 'Card (Demo verified)'}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[#0F1111] pt-2">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(confirmedOrder.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={resetAndClose}
                className="w-full mt-6 py-2.5 text-sm font-semibold text-[#0F1111] bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] rounded-full cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
