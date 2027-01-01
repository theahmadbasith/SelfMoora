import { currentOutlet } from './outlet';

export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T = any>(
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(
      `/api/${path}`,
      body === undefined
        ? { signal: AbortSignal.timeout(20_000) }
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(25_000),
          },
    );
  } catch {
    throw new RequestError(
      0,
      'Koneksi terputus. Periksa internet lalu coba lagi.',
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new RequestError(
      response.status,
      data?.error ?? 'Server tidak bisa dihubungi. Coba lagi.',
    );
  return data;
}

export interface NewOrder {
  id: string;
  customerName: string;
  whatsapp?: string;
  table: string;
  methodId?: string;
  voucherCode?: string;
  expectedTotal: number;
  split?: { amount: number; method: 'qris' | 'tunai' }[];
  cart: {
    id: string | number;
    qty: number;
    notes?: string;
    selectedVariants?: any[];
  }[];
}

export const sendOrder = ({ cart, ...order }: NewOrder) =>
  request<{ order: any }>('orders', {
    action: 'create',
    ...order,
    outletId: currentOutlet(),
    items: cart.map((c) => ({
      productId: String(c.id),
      quantity: c.qty,
      notes: c.notes ?? '',
      variants: (c.selectedVariants ?? []).map((v) => ({
        groupName: v.groupName,
        optionName: v.optionName,
      })),
    })),
  });
export const sendCancel = (id: string, force = false) =>
  request<{ order: any }>('orders', { action: 'cancel', id, force });
export const sendPushToken = (id: string, token: string) =>
  request('orders', { action: 'token', id, token });
export const startPayment = (
  id: string,
  split: number,
  channel: string | null,
) =>
  request<{ token: string; clientKey: string; production: boolean }>('pay', {
    id,
    split,
    channel,
  });
export const checkPayment = (id: string) =>
  request<{ order: any; waiting: boolean }>('pay', { action: 'check', id });
export const findVoucher = (code: string) =>
  request<{ voucher: any }>('voucher', { code });
export const callWaiter = (table: string) =>
  request('waiter', { outletId: currentOutlet(), table });
export const askReadyNotice = (id: string) => request('ready', { id });
