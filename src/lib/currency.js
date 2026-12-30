const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(amount) {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value)) return '₹0';
  return inrFormatter.format(value);
}

export function getDiscountInfo(price, mrp) {
  const validMrp = mrp && mrp > price ? mrp : null;
  const percent = validMrp ? Math.round(((validMrp - price) / validMrp) * 100) : 0;
  return { mrp: validMrp, percent };
}

