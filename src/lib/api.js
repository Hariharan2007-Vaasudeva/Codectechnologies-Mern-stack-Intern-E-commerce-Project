async function request(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getConfig: () => request('/api/config'),

  getProducts: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.inStock) qs.set('inStock', 'true');
    if (params.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/products${suffix}`);
  },

  getRecommendations: (payload) =>
    request('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminStatus: () => request('/api/auth/admin-status'),

  claimAdmin: (payload, token = null) =>
    request(
      '/api/auth/claim-admin',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  me: (token) => request('/api/auth/me', {}, token),

  getMyOrders: (token) => request('/api/orders/mine', {}, token),

  createOrder: (payload, token = null) =>
    request(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getAdminOverview: (token) => request('/api/admin/overview', {}, token),

  getAdminOrders: (token) => request('/api/admin/orders', {}, token),

  updateOrderStatus: (id, status, token) =>
    request(
      `/api/admin/orders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  createProduct: (payload, token) =>
    request(
      '/api/admin/products',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateProduct: (id, payload, token) =>
    request(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  deleteProduct: (id, token) =>
    request(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
};
