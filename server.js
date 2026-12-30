import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createServer as createViteServer } from 'vite';
import {
  initDatabase,
  getDatabaseMode,
  hasAdminAccount,
  findUserByEmail,
  findUserById,
  createUser,
  promoteUserToAdmin,
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  decrementStock,
  incrementStock,
  createOrder,
  listOrders,
  updateOrderStatus,
} from './server/db.js';
import { generateProductRecommendations } from './server/ai.js';

const PORT = Number(process.env.PORT ?? 3000);
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const VALID_CATEGORIES = new Set(['Audio', 'Lighting', 'Desk', 'Living']);
const VALID_ORDER_STATUSES = new Set([
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]);
const FREE_SHIPPING_THRESHOLD = 10000;
const FLAT_SHIPPING_FEE = 199;
const TAX_RATE = 0.08;
const VALID_PAYMENT_METHODS = new Set(['cash_on_delivery', 'upi_demo', 'card_demo']);

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, JWT_SECRET, {
    expiresIn: '24h',
  });
}

function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isValidImageUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

async function resolveAuthUser(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded || typeof decoded.sub !== 'string') return null;
    return await findUserById(decoded.sub);
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const user = await resolveAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

async function requireAdmin(req, res, next) {
  const user = await resolveAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required for this action.' });
    return;
  }
  req.user = user;
  next();
}

async function computePricing(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('Your cart is empty.');
  }
  const items = [];
  const qtyByProduct = new Map();
  let subtotal = 0;

  for (const raw of rawItems) {
    const productId = sanitizeString(raw?.productId, 80);
    const variant = sanitizeString(raw?.variant, 80) || 'Standard';
    const quantity = Number(raw?.quantity);
    if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('Invalid cart item quantity.');
    }
    const product = await getProductById(productId);
    if (!product) {
      throw new Error(`Product ${productId} is no longer available.`);
    }
    const combinedQty = (qtyByProduct.get(product.id) ?? 0) + quantity;
    if (product.stock < combinedQty) {
      throw new Error(`Only ${product.stock} unit(s) left for ${product.name}.`);
    }
    qtyByProduct.set(product.id, combinedQty);
    const lineTotal = Number((product.price * quantity).toFixed(2));
    subtotal += lineTotal;
    items.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      variant,
      quantity,
      unitPrice: product.price,
      lineTotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const tax = Number((subtotal * TAX_RATE).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));
  return { items, subtotal, shippingFee, tax, total };
}

async function bootstrapServer() {
  await initDatabase();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/config', async (_req, res) => {
    const hasAdmin = await hasAdminAccount();
    res.json({
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      flatShippingFee: FLAT_SHIPPING_FEE,
      taxRate: TAX_RATE,
      hasAdmin,
      adminPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.get('/api/auth/admin-status', async (_req, res) => {
    res.json({
      hasAdmin: await hasAdminAccount(),
      passcodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const name = sanitizeString(req.body?.name, 80);
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const user = await createUser({ name, email, password, role: 'customer' });
      const token = signToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const stored = await findUserByEmail(email);
      if (!stored) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const match = await bcrypt.compare(password, stored.passwordHash);
      if (!match) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const user = {
        id: stored.id,
        name: stored.name,
        email: stored.email,
        role: stored.role,
        createdAt: stored.createdAt,
      };
      const token = signToken(user);
      res.json({ token, user });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  let claimingAdmin = false;
  app.post('/api/auth/claim-admin', async (req, res) => {
    if (claimingAdmin) {
      res.status(409).json({ error: 'Admin setup is currently in progress.' });
      return;
    }
    claimingAdmin = true;
    try {
      const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();
      const providedPasscode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      const hasAdmin = await hasAdminAccount();

      if (configuredPasscode) {
        if (!providedPasscode || !safeEqual(providedPasscode, configuredPasscode)) {
          res.status(403).json({ error: 'Invalid admin passcode.' });
          return;
        }
      } else if (hasAdmin) {
        res.status(403).json({ error: 'An admin account has already been claimed. Please sign in.' });
        return;
      }

      const authed = await resolveAuthUser(req);
      if (authed && configuredPasscode) {
        const promoted = await promoteUserToAdmin(authed.id);
        if (promoted) {
          res.json({ token: signToken(promoted), user: promoted });
          return;
        }
      }

      const name = sanitizeString(req.body?.name, 80) || 'Store Admin';
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid admin email.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        if (configuredPasscode) {
          const passwordMatches = await bcrypt.compare(password, existing.passwordHash);
          if (!passwordMatches) {
            res.status(401).json({ error: 'Account exists. Enter the matching password to elevate.' });
            return;
          }
          const promoted = await promoteUserToAdmin(existing.id);
          if (promoted) {
            res.json({ token: signToken(promoted), user: promoted });
            return;
          }
        }
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const user = await createUser({ name, email, password, role: 'admin' });
      const token = signToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      console.error('Claim admin error:', err);
      res.status(500).json({ error: 'Unable to complete admin setup.' });
    } finally {
      claimingAdmin = false;
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  app.get('/api/products', async (req, res) => {
    try {
      const search = sanitizeString(req.query.search, 120);
      const category = sanitizeString(req.query.category, 40);
      const sort = sanitizeString(req.query.sort, 40);
      const inStockOnly = req.query.inStock === 'true';
      const maxPriceRaw = Number(req.query.maxPrice);
      const maxPrice = Number.isFinite(maxPriceRaw) && maxPriceRaw > 0 ? maxPriceRaw : undefined;

      const products = await listProducts({ search, category, sort, inStockOnly, maxPrice });
      res.json({ products });
    } catch (err) {
      console.error('List products error:', err);
      res.status(500).json({ error: 'Failed to load catalog.' });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      const id = sanitizeString(req.params.id, 80);
      const product = await getProductById(id);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product });
    } catch (err) {
      console.error('Get product error:', err);
      res.status(500).json({ error: 'Failed to load product.' });
    }
  });

  app.post('/api/recommendations', async (req, res) => {
    try {
      const prompt = sanitizeString(req.body?.prompt, 400);
      const focusProductId = sanitizeString(req.body?.focusProductId, 80) || undefined;
      const cartProductIds = Array.isArray(req.body?.cartProductIds)
        ? req.body.cartProductIds.map((id) => sanitizeString(id, 80)).filter(Boolean).slice(0, 20)
        : [];
      const viewedProductIds = Array.isArray(req.body?.viewedProductIds)
        ? req.body.viewedProductIds.map((id) => sanitizeString(id, 80)).filter(Boolean).slice(0, 20)
        : [];

      const catalog = await listProducts({ inStockOnly: true });
      const result = await generateProductRecommendations({
        prompt,
        cartProductIds,
        viewedProductIds,
        focusProductId,
        catalog,
      });
      res.json(result);
    } catch (err) {
      console.error('Recommendations error:', err);
      const msg = String(err?.message ?? 'Recommendation engine unavailable.');
      if (
        msg.includes('GEMINI_API_KEY') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED')
      ) {
        res.status(503).json({
          error: 'AI recommendations require a valid Gemini API key in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || err?.status === 429) {
        res.status(429).json({
          error: 'AI recommendation quota reached. Please try again in a moment.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to generate recommendations right now. Please try again.',
      });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const user = await resolveAuthUser(req);
      const rawAddress = req.body?.shippingAddress ?? {};
      const shippingAddress = {
        fullName: sanitizeString(rawAddress.fullName, 100),
        email: sanitizeString(rawAddress.email, 160).toLowerCase(),
        phone: sanitizeString(rawAddress.phone, 40),
        street: sanitizeString(rawAddress.street, 180),
        city: sanitizeString(rawAddress.city, 80),
        postalCode: sanitizeString(rawAddress.postalCode, 30),
        country: sanitizeString(rawAddress.country, 80) || 'India',
      };

      if (
        shippingAddress.fullName.length < 2 ||
        !isValidEmail(shippingAddress.email) ||
        shippingAddress.phone.length < 6 ||
        shippingAddress.street.length < 4 ||
        shippingAddress.city.length < 2 ||
        shippingAddress.postalCode.length < 3
      ) {
        res.status(400).json({ error: 'Please complete all required shipping address fields.' });
        return;
      }

      const requestedMethod = sanitizeString(req.body?.paymentMethod, 30);
      const paymentMethod = VALID_PAYMENT_METHODS.has(requestedMethod)
        ? requestedMethod
        : 'cash_on_delivery';

      const pricing = await computePricing(req.body?.items);
      const paymentStatus = paymentMethod === 'cash_on_delivery' ? 'pending_cod' : 'demo_verified';

      const decremented = [];
      for (const item of pricing.items) {
        const ok = await decrementStock(item.productId, item.quantity);
        if (!ok) {
          for (const prev of decremented) {
            await incrementStock(prev.productId, prev.quantity).catch(() => {});
          }
          res.status(409).json({
            error: `Insufficient stock remaining for ${item.name}. Please adjust your cart.`,
          });
          return;
        }
        decremented.push({ productId: item.productId, quantity: item.quantity });
      }

      let order;
      try {
        order = await createOrder({
          userId: user?.id,
          customerEmail: user?.email ?? shippingAddress.email,
          items: pricing.items,
          shippingAddress,
          paymentMethod,
          paymentStatus,
          subtotal: pricing.subtotal,
          shippingFee: pricing.shippingFee,
          tax: pricing.tax,
          total: pricing.total,
          status: paymentStatus === 'demo_verified' ? 'Processing' : 'Pending',
        });
      } catch (orderErr) {
        for (const prev of decremented) {
          await incrementStock(prev.productId, prev.quantity).catch(() => {});
        }
        throw orderErr;
      }

      res.status(201).json({ order });
    } catch (err) {
      console.error('Create order error:', err);
      res.status(400).json({ error: err?.message ?? 'Unable to place order.' });
    }
  });

  app.get('/api/orders/mine', requireAuth, async (req, res) => {
    try {
      const orders = await listOrders({ userId: req.user.id });
      res.json({ orders });
    } catch (err) {
      console.error('My orders error:', err);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const [products, orders] = await Promise.all([listProducts(), listOrders()]);
      const totalRevenue = Number(
        orders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + o.total, 0)
          .toFixed(2)
      );
      const lowStockCount = products.filter(
        (p) => p.stock > 0 && p.stock <= p.lowStockThreshold
      ).length;
      const outOfStockCount = products.filter((p) => p.stock === 0).length;

      res.json({
        overview: {
          totalRevenue,
          orderCount: orders.length,
          productCount: products.length,
          lowStockCount,
          outOfStockCount,
          databaseMode: getDatabaseMode(),
          adminPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
        },
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const name = sanitizeString(req.body?.name, 100);
      const sku = sanitizeString(req.body?.sku, 40).toUpperCase();
      const category = sanitizeString(req.body?.category, 30);
      const price = Number(req.body?.price);
      const mrpRaw = Number(req.body?.mrp);
      const stock = Number(req.body?.stock);
      const lowStockThreshold = Number(req.body?.lowStockThreshold ?? 5);
      const material = sanitizeString(req.body?.material, 80) || 'Anodized Aluminum';
      const summary = sanitizeString(req.body?.summary, 240);
      const description = sanitizeString(req.body?.description, 1200) || summary;
      const rawVariants = Array.isArray(req.body?.variants)
        ? req.body.variants.map((v) => sanitizeString(v, 50)).filter(Boolean)
        : ['Standard'];
      const rawImageUrl = req.body?.imageUrl;
      const imageUrl = isValidImageUrl(rawImageUrl) ? rawImageUrl.trim() : undefined;

      if (!name || !sku || !VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Name, SKU, and valid category are required.' });
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Price must be a positive number.' });
        return;
      }
      if (!Number.isInteger(stock) || stock < 0) {
        res.status(400).json({ error: 'Stock must be a non-negative integer.' });
        return;
      }

      const mrp = Number.isFinite(mrpRaw) && mrpRaw >= price ? mrpRaw : Math.round(price * 1.15);

      const product = await createProduct({
        sku,
        name,
        category,
        price: Number(price.toFixed(2)),
        mrp: Number(mrp.toFixed(2)),
        rating: 4.5,
        reviewCount: 0,
        stock,
        lowStockThreshold:
          Number.isInteger(lowStockThreshold) && lowStockThreshold >= 0 ? lowStockThreshold : 5,
        material,
        summary: summary || `${name} crafted in ${material}.`,
        description: description || `${name} crafted in ${material}.`,
        variants: rawVariants.length > 0 ? rawVariants : ['Standard'],
        imageUrl,
        illustrationKey: imageUrl ? undefined : 'tray',
        featured: Boolean(req.body?.featured),
        tags: Array.isArray(req.body?.tags)
          ? req.body.tags.map((t) => sanitizeString(t, 40)).filter(Boolean)
          : [category.toLowerCase()],
        specs: Array.isArray(req.body?.specs)
          ? req.body.specs
              .map((s) => ({
                label: sanitizeString(s?.label, 40),
                value: sanitizeString(s?.value, 120),
              }))
              .filter((s) => s.label && s.value)
          : [{ label: 'Material', value: material }],
      });

      res.status(201).json({ product });
    } catch (err) {
      if (err?.code === 11000) {
        res.status(409).json({ error: 'A product with that SKU already exists.' });
        return;
      }
      console.error('Create product error:', err);
      res.status(500).json({ error: 'Unable to create product.' });
    }
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = sanitizeString(req.params.id, 80);
      const patch = {};

      if (req.body?.name !== undefined) {
        const name = sanitizeString(req.body.name, 100);
        if (!name) {
          res.status(400).json({ error: 'Product name cannot be empty.' });
          return;
        }
        patch.name = name;
      }
      if (req.body?.sku !== undefined) {
        const sku = sanitizeString(req.body.sku, 40).toUpperCase();
        if (sku) patch.sku = sku;
      }
      if (req.body?.category !== undefined) {
        const category = sanitizeString(req.body.category, 30);
        if (!VALID_CATEGORIES.has(category)) {
          res.status(400).json({ error: 'Invalid category.' });
          return;
        }
        patch.category = category;
      }
      if (req.body?.price !== undefined) {
        const price = Number(req.body.price);
        if (!Number.isFinite(price) || price <= 0) {
          res.status(400).json({ error: 'Price must be positive.' });
          return;
        }
        patch.price = Number(price.toFixed(2));
      }
      if (req.body?.mrp !== undefined) {
        const mrp = Number(req.body.mrp);
        if (Number.isFinite(mrp) && mrp > 0) {
          patch.mrp = Number(mrp.toFixed(2));
        }
      }
      if (req.body?.stock !== undefined) {
        const stock = Number(req.body.stock);
        if (!Number.isInteger(stock) || stock < 0) {
          res.status(400).json({ error: 'Stock must be a non-negative integer.' });
          return;
        }
        patch.stock = stock;
      }
      if (req.body?.lowStockThreshold !== undefined) {
        const threshold = Number(req.body.lowStockThreshold);
        if (Number.isInteger(threshold) && threshold >= 0) patch.lowStockThreshold = threshold;
      }
      if (req.body?.material !== undefined) patch.material = sanitizeString(req.body.material, 80);
      if (req.body?.summary !== undefined) patch.summary = sanitizeString(req.body.summary, 240);
      if (req.body?.description !== undefined) {
        patch.description = sanitizeString(req.body.description, 1200);
      }
      if (Array.isArray(req.body?.variants)) {
        const variants = req.body.variants.map((v) => sanitizeString(v, 50)).filter(Boolean);
        patch.variants = variants.length > 0 ? variants : ['Standard'];
      }
      if (req.body?.imageUrl !== undefined) {
        if (req.body.imageUrl === '' || req.body.imageUrl === null) {
          patch.imageUrl = undefined;
        } else if (isValidImageUrl(req.body.imageUrl)) {
          patch.imageUrl = req.body.imageUrl.trim();
        }
      }
      if (req.body?.featured !== undefined) patch.featured = Boolean(req.body.featured);

      const updated = await updateProduct(id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    } catch (err) {
      if (err?.code === 11000) {
        res.status(409).json({ error: 'A product with that SKU already exists.' });
        return;
      }
      console.error('Update product error:', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = sanitizeString(req.params.id, 80);
      const deleted = await deleteProduct(id);
      if (!deleted) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      console.error('Delete product error:', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    try {
      const orders = await listOrders();
      res.json({ orders });
    } catch (err) {
      console.error('Admin orders error:', err);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    try {
      const id = sanitizeString(req.params.id, 80);
      const status = sanitizeString(req.body?.status, 30);
      if (!VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const order = await updateOrderStatus(id, status);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order });
    } catch (err) {
      console.error('Update order error:', err);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Morrow server listening on http://localhost:${PORT}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
