// Backend (Bot) ga so'rov yuborish
import type { Bootstrap, Me, Order, DeliveryMethod } from './types';

// Bo'sh bo'lsa — o'sha domen (/api/* next.config.mjs orqali backendga proksi qilinadi)
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');

// Papkadan yuklangan rasmlar (rasmlar/NN_nomi.jpg) mini ilovaning o'zida ham bor (public/rasmlar):
// ular Vercel CDN'dan darhol ochiladi va backend uxlab qolsa ham ko'rinadi. Xarita bootstrap'dan keladi
let folderFiles: Record<string, string> = {};
export const setFolderFiles = (files?: Record<string, string> | null) => {
  folderFiles = files || {};
};

export const backendImageUrl = (id: number) => `${API_URL}/api/images/${id}`;

export const imageUrl = (id?: number | null) => {
  if (!id) return '/images/logo-sm.webp';
  return folderFiles[id] ? `/rasmlar/${folderFiles[id]}` : backendImageUrl(id);
};

// Kartochkalar uchun kichik nusxa (public/rasmlar/sm, 480px webp) — 4-5 marta yengil. Fayl bo'lmasa asl rasm ochiladi
export const thumbUrl = (id?: number | null) => {
  const f = id ? folderFiles[id] : null;
  return f ? `/rasmlar/sm/${f.replace(/\.\w+$/, '')}.webp` : imageUrl(id);
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: Record<string, unknown>) {
    super(message);
  }
}

function initData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData || '';
}

// Saytdan (Telegramsiz) kirganda: brauzerda saqlanadigan tasodifiy "mehmon" kaliti.
// Buyurtmalar shu kalitga bog'lanadi — shu brauzerda "Buyurtmalarim" ko'rinadi.
const GUEST_KEY = 'ts-guest';
let guest = '';

function guestToken(): string {
  if (guest) return guest;
  try {
    guest = localStorage.getItem(GUEST_KEY) || '';
  } catch {}
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(guest)) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    guest = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem(GUEST_KEY, guest);
    } catch {}
  }
  return guest;
}

async function request<T>(path: string, opts: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) };
  if (opts.body && !(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  else if (initData()) headers['X-Telegram-Init-Data'] = initData();
  else if (typeof window !== 'undefined') headers['X-Guest-Token'] = guestToken();
  const res = await fetch(API_URL + path, { ...opts, headers });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // JSON emas — Vercel/Render xato sahifasi (masalan, server uxlab qolgan va uyg'onmoqda)
    throw new ApiError(res.status, res.statusText || 'bad_response');
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || res.statusText, data);
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export interface CheckoutPayload {
  items: { product_id: number; qty: number; variant?: string | null; color?: string | null }[];
  delivery_method: DeliveryMethod;
  customer_name: string;
  phone: string;
  address?: string;
  postal_code?: string;
  desired_date?: string;
  comment?: string;
}

export const api = {
  bootstrap: () => request<Bootstrap>('/api/bootstrap'),
  me: () => request<Me>('/api/me'),
  updateMe: (d: Partial<Pick<Me, 'lang' | 'phone'>>) => request<Me>('/api/me', { method: 'PATCH', body: json(d) }),
  createOrder: (d: CheckoutPayload) => request<Order>('/api/orders', { method: 'POST', body: json(d) }),
  orders: () => request<Order[]>('/api/orders'),
  order: (id: number) => request<Order>(`/api/orders/${id}`),
  uploadReceipt: (id: number, file: Blob) => {
    const fd = new FormData();
    fd.append('receipt', file, 'receipt.jpg');
    return request<Order>(`/api/orders/${id}/receipt`, { method: 'POST', body: fd });
  },
};

// Admin panel uchun umumiy so'rov
export const adminRequest = <T>(path: string, token: string, opts: RequestInit = {}) =>
  request<T>(`/api/admin${path}`, { ...opts, token });

// Render bepul tarifda server uxlab qoladi — oldindan uyg'otib qo'yish uchun
export const wakeServer = () => fetch(`${API_URL}/api/health`).catch(() => null);

export const adminLogin = (body: { password?: string; initData?: string }) =>
  request<{ token: string }>('/api/admin/login', { method: 'POST', body: json(body), token: 'none' });
