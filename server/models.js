import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['Audio', 'Lighting', 'Desk', 'Living'], required: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    rating: { type: Number, default: 4.5, min: 1, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    stock: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, default: 6, min: 0 },
    material: { type: String, required: true },
    summary: { type: String, required: true },
    description: { type: String, required: true },
    variants: { type: [String], default: ['Standard'] },
    imageUrl: { type: String },
    illustrationKey: { type: String, enum: ['clock', 'monitor-stand', 'headphones', 'tray'] },
    featured: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    specs: {
      type: [
        {
          label: { type: String, required: true },
          value: { type: String, required: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: String },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    items: {
      type: [
        {
          productId: { type: String, required: true },
          sku: { type: String, required: true },
          name: { type: String, required: true },
          variant: { type: String, required: true },
          quantity: { type: Number, required: true, min: 1 },
          unitPrice: { type: Number, required: true, min: 0 },
          lineTotal: { type: Number, required: true, min: 0 },
        },
      ],
      required: true,
    },
    shippingAddress: {
      fullName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
    },
    paymentMethod: {
      type: String,
      enum: ['cash_on_delivery', 'upi_demo', 'card_demo'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending_cod', 'demo_verified'],
      required: true,
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const ProductModel = mongoose.models.Product || mongoose.model('Product', ProductSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', OrderSchema);
