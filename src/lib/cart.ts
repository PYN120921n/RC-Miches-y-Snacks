import { useSyncExternalStore } from 'react';

/** Carrito del cliente (localStorage). Los precios que se muestran son una estimación:
 *  el servidor SIEMPRE recalcula todo al cotizar y al crear el pedido. */
export interface CartItem {
  key: string;
  productId: string;
  name: string;
  emoji?: string | null;
  image?: string | null;
  unitPrice: number;
  quantity: number;
  optionIds: string[];
  optionLabels: string[];
  notes?: string;
  redeem?: boolean;
  pointsCost?: number;
  containsAlcohol?: boolean;
}

const STORAGE_KEY = 'rc-cart-v1';
const EMPTY: CartItem[] = [];
let items: CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function isItem(v: unknown): v is CartItem {
  const i = v as CartItem;
  return !!i && typeof i.key === 'string' && typeof i.productId === 'string' && typeof i.quantity === 'number' && Array.isArray(i.optionIds);
}

function emit(persist = true) {
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* almacenamiento no disponible */
    }
  }
  listeners.forEach((l) => l());
}

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    items = Array.isArray(parsed) && parsed.every(isItem) && parsed.length > 0 ? (parsed as CartItem[]) : EMPTY;
  } catch {
    items = EMPTY;
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    try {
      const parsed: unknown = e.newValue ? JSON.parse(e.newValue) : [];
      items = Array.isArray(parsed) && parsed.every(isItem) && parsed.length > 0 ? (parsed as CartItem[]) : EMPTY;
    } catch {
      items = EMPTY;
    }
    emit(false);
  });
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function getSnapshot() {
  load();
  return items;
}
function getServerSnapshot() {
  return EMPTY;
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function lineKey(i: { productId: string; optionIds: string[]; notes?: string; redeem?: boolean }): string {
  return [i.productId, [...i.optionIds].sort().join(','), (i.notes ?? '').trim(), i.redeem ? 'r' : ''].join('|');
}

export const cartActions = {
  add(item: Omit<CartItem, 'key'>) {
    load();
    const key = lineKey(item);
    const idx = items.findIndex((i) => i.key === key);
    items =
      idx >= 0
        ? items.map((i, n) => (n === idx ? { ...i, quantity: Math.min(i.quantity + item.quantity, 50) } : i))
        : [...items, { ...item, key }];
    emit();
  },
  setQty(key: string, quantity: number) {
    load();
    items = quantity <= 0 ? items.filter((i) => i.key !== key) : items.map((i) => (i.key === key ? { ...i, quantity: Math.min(quantity, 50) } : i));
    emit();
  },
  remove(key: string) {
    load();
    items = items.filter((i) => i.key !== key);
    emit();
  },
  clear() {
    load();
    items = EMPTY;
    emit();
  },
};

export function cartCount(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.quantity, 0);
}
export function cartSubtotal(list: CartItem[]): number {
  return list.reduce((n, i) => n + i.unitPrice * i.quantity, 0);
}

// ───────── Estado del cajón del carrito ─────────
let drawerOpen = false;
const drawerListeners = new Set<() => void>();
export function setCartOpen(open: boolean) {
  drawerOpen = open;
  drawerListeners.forEach((l) => l());
}
function subscribeDrawer(l: () => void) {
  drawerListeners.add(l);
  return () => {
    drawerListeners.delete(l);
  };
}
export function useCartOpen(): boolean {
  return useSyncExternalStore(subscribeDrawer, () => drawerOpen, () => false);
}
