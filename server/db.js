import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { OrderModel, ProductModel, UserModel } from './models.js';
import { SEED_PRODUCTS } from './seedData.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

let mode = 'local_file';
let localData = null;

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function hydrateProductDefaults(item) {
  const seedMatch = SEED_PRODUCTS.find((p) => p.id === item.id);
  const price = Number(item.price ?? 0);
  return {
    id: String(item.id),
    sku: String(item.sku),
    name: String(item.name),
    category: String(item.category),
    price,
    mrp: Number(item.mrp ?? seedMatch?.mrp ?? Math.round(price * 1.18)),
    rating: Number(item.rating ?? seedMatch?.rating ?? 4.6),
    reviewCount: Number(item.reviewCount ?? seedMatch?.reviewCount ?? 42),
    stock: Number(item.stock ?? 0),
    lowStockThreshold: Number(item.lowStockThreshold ?? 5),
    material: String(item.material ?? 'Aluminum'),
    summary: String(item.summary ?? ''),
    description: String(item.description ?? item.summary ?? ''),
    variants: Array.isArray(item.variants) ? item.variants.map(String) : ['Standard'],
    imageUrl: typeof item.imageUrl === 'string' && item.imageUrl.length > 0 ? item.imageUrl : undefined,
    illustrationKey: item.illustrationKey,
    featured: Boolean(item.featured),
    tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    specs: Array.isArray(item.specs)
      ? item.specs.map((s) => ({ label: String(s.label), value: String(s.value) }))
      : [],
    createdAt: new Date(item.createdAt ?? Date.now()).toISOString(),
    updatedAt: new Date(item.updatedAt ?? Date.now()).toISOString(),
  };
}

function loadLocalStore() {
  if (localData) return localData;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.users) && Array.isArray(parsed.orders)) {
        const legacyUsdMap = new Map(SEED_PRODUCTS.map((p) => [p.id, p]));
        let migrated = false;
        parsed.products = parsed.products.map((item) => {
          const seed = legacyUsdMap.get(item.id);
          if (seed && Number(item.price) < 500 && Number(seed.price) >= 5000) {
            migrated = true;
            return hydrateProductDefaults({ ...item, price: seed.price, mrp: seed.mrp });
          }
          return hydrateProductDefaults(item);
        });
        localData = parsed;
        if (migrated) saveLocalStore(localData);
        return localData;
      }
    } catch {
      // Fall back to fresh seed data if store.json is corrupted
    }
  }
  localData = {
    users: [],
    products: [...SEED_PRODUCTS],
    orders: [],
    orderSeq: 1041,
  };
  saveLocalStore(localData);
  return localData;
}

function saveLocalStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export async function initDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      const count = await ProductModel.countDocuments();
      if (count === 0) {
        await ProductModel.insertMany(SEED_PRODUCTS);
      }
      mode = 'mongodb';
      console.log('Connected to MongoDB');
      return mode;
    } catch (err) {
      console.warn('MongoDB connection failed, using persistent local store:', err.message);
    }
  }
  loadLocalStore();
  mode = 'local_file';
  console.log('Using persistent local store at data/store.json');
  return mode;
}

export function getDatabaseMode() {
  return mode;
}

// Users
export async function hasAdminAccount() {
  if (mode === 'mongodb') {
    const admin = await UserModel.exists({ role: 'admin' });
    return Boolean(admin);
  }
  return loadLocalStore().users.some((u) => u.role === 'admin');
}

export async function findUserByEmail(email) {
  const normalized = email.trim().toLowerCase();
  if (mode === 'mongodb') {
    const doc = await UserModel.findOne({ email: normalized }).lean();
    if (!doc) return null;
    return {
      id: doc.id,
      name: doc.name,
      email: doc.email,
      passwordHash: doc.passwordHash,
      role: doc.role,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }
  return loadLocalStore().users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserById(id) {
  if (mode === 'mongodb') {
    const doc = await UserModel.findOne({ id }).lean();
    if (!doc) return null;
    return {
      id: doc.id,
      name: doc.name,
      email: doc.email,
      role: doc.role,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }
  const user = loadLocalStore().users.find((u) => u.id === id);
  return user ? toPublicUser(user) : null;
}

export async function createUser({ name, email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const newUser = {
    id: `usr-${crypto.randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    createdAt: new Date().toISOString(),
  };

  if (mode === 'mongodb') {
    await UserModel.create(newUser);
    return toPublicUser(newUser);
  }
  const store = loadLocalStore();
  store.users.push(newUser);
  saveLocalStore(store);
  return toPublicUser(newUser);
}

export async function promoteUserToAdmin(userId) {
  if (mode === 'mongodb') {
    const doc = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: { role: 'admin' } },
      { new: true }
    ).lean();
    if (!doc) return null;
    return {
      id: doc.id,
      name: doc.name,
      email: doc.email,
      role: doc.role,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }
  const store = loadLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  user.role = 'admin';
  saveLocalStore(store);
  return toPublicUser(user);
}

// Products
export async function listProducts(query = {}) {
  let items;
  if (mode === 'mongodb') {
    const docs = await ProductModel.find({}).lean();
    items = docs.map(hydrateProductDefaults);
  } else {
    items = [...loadLocalStore().products].map(hydrateProductDefaults);
  }

  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  const category = typeof query.category === 'string' ? query.category.trim() : '';

  if (category && category !== 'All') {
    items = items.filter((p) => p.category === category);
  }
  if (search) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.summary.toLowerCase().includes(search) ||
        p.material.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.tags.some((t) => t.toLowerCase().includes(search))
    );
  }
  if (query.inStockOnly) {
    items = items.filter((p) => p.stock > 0);
  }
  if (typeof query.maxPrice === 'number' && Number.isFinite(query.maxPrice) && query.maxPrice > 0) {
    items = items.filter((p) => p.price <= query.maxPrice);
  }

  switch (query.sort) {
    case 'price_asc':
      items.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      items.sort((a, b) => b.price - a.price);
      break;
    case 'rating_desc':
      items.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    case 'name_asc':
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      items.sort((a, b) => Number(b.featured) - Number(a.featured) || a.sku.localeCompare(b.sku));
      break;
  }

  return items;
}

export async function getProductById(id) {
  if (mode === 'mongodb') {
    const doc = await ProductModel.findOne({ id }).lean();
    return doc ? hydrateProductDefaults(doc) : null;
  }
  const found = loadLocalStore().products.find((p) => p.id === id);
  return found ? hydrateProductDefaults(found) : null;
}

export async function createProduct(input) {
  const now = new Date().toISOString();
  const product = hydrateProductDefaults({
    ...input,
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    sku: input.sku.trim().toUpperCase(),
    createdAt: now,
    updatedAt: now,
  });

  if (mode === 'mongodb') {
    const created = await ProductModel.create(product);
    return hydrateProductDefaults(created.toObject());
  }
  const store = loadLocalStore();
  if (store.products.some((p) => p.sku.toUpperCase() === product.sku.toUpperCase())) {
    const err = new Error('A product with that SKU already exists.');
    err.code = 11000;
    throw err;
  }
  store.products.unshift(product);
  saveLocalStore(store);
  return product;
}

export async function updateProduct(id, patch) {
  const updatedAt = new Date().toISOString();
  if (mode === 'mongodb') {
    const doc = await ProductModel.findOneAndUpdate(
      { id },
      { $set: { ...patch, updatedAt } },
      { new: true }
    ).lean();
    return doc ? hydrateProductDefaults(doc) : null;
  }
  const store = loadLocalStore();
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  if (
    patch.sku &&
    store.products.some((p, i) => i !== idx && p.sku.toUpperCase() === patch.sku.toUpperCase())
  ) {
    const err = new Error('A product with that SKU already exists.');
    err.code = 11000;
    throw err;
  }
  store.products[idx] = hydrateProductDefaults({
    ...store.products[idx],
    ...patch,
    updatedAt,
  });
  saveLocalStore(store);
  return store.products[idx];
}

export async function deleteProduct(id) {
  if (mode === 'mongodb') {
    const res = await ProductModel.deleteOne({ id });
    return (res.deletedCount ?? 0) > 0;
  }
  const store = loadLocalStore();
  const before = store.products.length;
  store.products = store.products.filter((p) => p.id !== id);
  if (store.products.length === before) return false;
  saveLocalStore(store);
  return true;
}

export async function decrementStock(productId, quantity) {
  if (mode === 'mongodb') {
    const res = await ProductModel.findOneAndUpdate(
      { id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity }, $set: { updatedAt: new Date() } },
      { new: true }
    );
    return Boolean(res);
  }
  const store = loadLocalStore();
  const prod = store.products.find((p) => p.id === productId);
  if (!prod || prod.stock < quantity) return false;
  prod.stock -= quantity;
  prod.updatedAt = new Date().toISOString();
  saveLocalStore(store);
  return true;
}

export async function incrementStock(productId, quantity) {
  if (mode === 'mongodb') {
    await ProductModel.findOneAndUpdate(
      { id: productId },
      { $inc: { stock: quantity }, $set: { updatedAt: new Date() } }
    );
    return;
  }
  const store = loadLocalStore();
  const prod = store.products.find((p) => p.id === productId);
  if (!prod) return;
  prod.stock += quantity;
  prod.updatedAt = new Date().toISOString();
  saveLocalStore(store);
}

// Orders
function sanitizeOrder(doc) {
  return {
    id: String(doc.id),
    orderNumber: String(doc.orderNumber),
    userId: doc.userId ? String(doc.userId) : undefined,
    customerEmail: String(doc.customerEmail),
    items: doc.items,
    shippingAddress: doc.shippingAddress,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    subtotal: Number(doc.subtotal),
    shippingFee: Number(doc.shippingFee),
    tax: Number(doc.tax),
    total: Number(doc.total),
    status: doc.status,
    createdAt: new Date(doc.createdAt ?? Date.now()).toISOString(),
    updatedAt: new Date(doc.updatedAt ?? Date.now()).toISOString(),
  };
}

export async function createOrder(input) {
  const now = new Date().toISOString();
  if (mode === 'mongodb') {
    const latest = await OrderModel.findOne({}, { orderNumber: 1 }).sort({ createdAt: -1 }).lean();
    const lastSeq = latest?.orderNumber ? Number(String(latest.orderNumber).replace(/^MRW-/, '')) : 1041;
    const nextSeq = Number.isFinite(lastSeq) ? lastSeq + 1 : 1042 + (await OrderModel.countDocuments());
    const order = {
      ...input,
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `MRW-${nextSeq}`,
      createdAt: now,
      updatedAt: now,
    };
    const created = await OrderModel.create(order);
    return sanitizeOrder(created.toObject());
  }
  const store = loadLocalStore();
  store.orderSeq += 1;
  const order = {
    ...input,
    id: `ord-${crypto.randomUUID().slice(0, 8)}`,
    orderNumber: `MRW-${store.orderSeq}`,
    createdAt: now,
    updatedAt: now,
  };
  store.orders.unshift(order);
  saveLocalStore(store);
  return order;
}

export async function listOrders(filter) {
  let orders;
  if (mode === 'mongodb') {
    const query = {};
    if (filter?.userId) query.userId = filter.userId;
    else if (filter?.email) query.customerEmail = filter.email.toLowerCase();
    const docs = await OrderModel.find(query).sort({ createdAt: -1 }).lean();
    orders = docs.map(sanitizeOrder);
  } else {
    orders = [...loadLocalStore().orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (filter?.userId) {
      orders = orders.filter((o) => o.userId === filter.userId);
    } else if (filter?.email) {
      const target = filter.email.toLowerCase();
      orders = orders.filter((o) => o.customerEmail.toLowerCase() === target);
    }
  }
  return orders;
}

export async function updateOrderStatus(id, status) {
  const updatedAt = new Date().toISOString();
  if (mode === 'mongodb') {
    const doc = await OrderModel.findOneAndUpdate(
      { id },
      { $set: { status, updatedAt } },
      { new: true }
    ).lean();
    return doc ? sanitizeOrder(doc) : null;
  }
  const store = loadLocalStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.status = status;
  order.updatedAt = updatedAt;
  saveLocalStore(store);
  return order;
}
