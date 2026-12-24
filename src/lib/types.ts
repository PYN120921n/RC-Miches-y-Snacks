export type Role = 'customer' | 'staff' | 'admin';
export type Fulfillment = 'pickup' | 'delivery';
export type PaymentMethod = 'transfer' | 'cash' | 'card';
export type PaymentStatus = 'pending' | 'proof_uploaded' | 'paid' | 'refunded';
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'out_for_delivery' | 'completed' | 'cancelled';
export type OrderChannel = 'web' | 'pos';
export type LedgerReason = 'earn' | 'redeem' | 'welcome' | 'adjust' | 'refund';

export interface Address {
  street: string;
  cross_streets?: string;
  house_number?: string;
  references?: string;
  zone_id?: string | null;
  lat?: number;
  lng?: number;
}

export interface Profile {
  theme?: string | null;
  avatar_path?: string | null;
  id: string;
  full_name: string;
  phone: string | null;
  role: Role;
  points_balance: number;
  default_address: Address | null;
  marketing_opt_in: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  emoji: string | null;
  color: string;
  sort_order: number;
  is_active: boolean;
}

export interface MenuOption {
  id: string;
  name: string;
  price_delta: number;
  is_default: boolean;
}
export interface MenuGroup {
  id: string;
  name: string;
  description: string | null;
  min_select: number;
  max_select: number;
  options: MenuOption[];
}
export interface MenuProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  image_path: string | null;
  badge: string | null;
  is_featured: boolean;
  contains_alcohol: boolean;
  available: boolean;
  category_id: string | null;
  groups: MenuGroup[];
  reward_points: number | null;
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  min_order: number;
  eta_minutes: number;
  days: number[];
  is_active: boolean;
  sort_order: number;
}

export interface OrderOptionSnapshot {
  group: string;
  name: string;
  price_delta: number;
}
export interface OrderItem {
  id: string;
  product_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  options: OrderOptionSnapshot[];
  notes: string | null;
  is_reward: boolean;
  points_cost: number;
}
export interface OrderEvent {
  id: string;
  status: OrderStatus | null;
  note: string | null;
  created_at: string;
}
export interface Order {
  id: string;
  number: number;
  code: string;
  user_id: string | null;
  channel: OrderChannel;
  fulfillment: Fulfillment;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  zone_id: string | null;
  zone_name: string | null;
  address: Address | null;
  scheduled_for: string | null;
  notes: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  cash_tendered: number | null;
  points_earned: number;
  points_redeemed: number;
  tracking_token: string;
  payment_proof_path: string | null;
  paid_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  completed_at: string | null;
  seen_at: string | null;
}
export interface LedgerEntry {
  id: string;
  delta: number;
  reason: LedgerReason;
  note: string | null;
  order_id: string | null;
  created_at: string;
}

// ───────── Cotización y pedido (contrato cliente ↔ servidor) ─────────
export interface QuoteLine {
  product_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  options: OrderOptionSnapshot[];
  notes: string;
  is_reward: boolean;
  points_cost: number;
  contains_alcohol: boolean;
}
export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  potential_points: number;
  points_earned: number;
  points_redeemed: number;
  has_alcohol: boolean;
  zone_name: string | null;
  issues: string[];
}

export interface CartLineInput {
  productId: string;
  quantity: number;
  optionIds: string[];
  notes?: string;
  redeem?: boolean;
}

export interface PlaceOrderInput {
  fulfillment: Fulfillment;
  zoneId: string | null;
  name: string;
  phone: string;
  email: string;
  address: { street: string; crossStreets: string; houseNumber: string; references: string };
  scheduledFor: string | null;
  paymentMethod: 'transfer' | 'cash';
  cashTendered: number | null;
  notes: string;
  ageConfirmed: boolean;
  consent: boolean;
  website: string; // señuelo anti-bots (debe ir vacío)
  items: CartLineInput[];
}

export type ActionResult = { ok: boolean; message?: string };

export type QuoteResponse = { ok: true; quote: Quote } | { ok: false; error: string };
export type PlaceOrderResult = { ok: true; url: string } | { ok: false; error: string };
export interface PosCustomer {
  id: string;
  full_name: string;
  points_balance: number;
}
