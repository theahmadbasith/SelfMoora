import { useSyncExternalStore } from 'react';
import { getLocalTransactionIds, saveLocalTransactionId } from '@/lib/utils';
import {
  checkPayment,
  request,
  RequestError,
  sendCancel,
  sendOrder,
  type NewOrder,
} from './api';
import { currentOutlet } from './outlet';
import { attemptKey } from '../../shared/attempt';

/** Satu-satunya tempat data dari server disimpan di layar. */
export interface State {
  status: 'loading' | 'choose' | 'ready' | 'error';
  message: string;
  outlets: { id: string; name: string; address: string }[];
  tables: Record<string, any[]>;
  sales: Record<string, number>;
  ordersLoaded: boolean;
}
let state: State = {
  status: 'loading',
  message: '',
  outlets: [],
  tables: {},
  sales: {},
  ordersLoaded: false,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useStore = <T>(select: (s: State) => T): T =>
  useSyncExternalStore(subscribe, () => select(state));

export const camel = (v: any): any => {
  if (Array.isArray(v)) return v.map(camel);
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [
      k.replace(/_([a-z])/g, (_, l) => l.toUpperCase()),
      camel(x),
    ]),
  );
};
/** Layar pesanan membaca dua gaya penulisan kolom, jadi keduanya disediakan. */
export const asOrder = (o: any) => ({
  ...o,
  ...camel(o),
  items: (o.items ?? []).map((i: any, n: number) => ({
    ...i,
    ...camel(i),
    id: `${o.id}-${n}`,
  })),
});

let menuText = '';
/** Ikut di alamat menu, supaya harga yang baru berganti tidak diambil dari simpanan CDN. */
let priceStamp = 0;
let priceTimer: ReturnType<typeof setTimeout> | undefined;
function watchPrices(at?: number | null) {
  clearTimeout(priceTimer);
  if (!at) return;
  priceTimer = setTimeout(
    () => {
      priceStamp = at;
      void loadMenu();
    },
    Math.max(0, at - Date.now()) + 300,
  );
}
export async function loadMenu() {
  const outlet = currentOutlet();
  try {
    if (!outlet) {
      const { outlets } = await request('menu');
      if (outlets.length === 1) {
        localStorage.setItem('moora_outlet', outlets[0].id);
        return loadMenu();
      }
      return set({ status: 'choose', outlets, message: '' });
    }
    const data = await request(
      `menu?outlet=${encodeURIComponent(outlet)}${priceStamp ? `&harga=${priceStamp}` : ''}`,
    );
    if (data.price_changes_at !== priceStamp)
      watchPrices(data.price_changes_at);
    const text = JSON.stringify(data);
    if (text === menuText && state.status === 'ready') return;
    menuText = text;
    set({
      status: 'ready',
      message: '',
      sales: data.sales ?? {},
      tables: {
        ...state.tables,
        storeSettings: [camel(data.settings)],
        products: camel(data.products),
        categories: camel(data.categories),
        banners: camel(data.banners),
        vouchers: camel(data.vouchers),
        paymentMethods: camel(data.methods),
      },
    });
  } catch (e) {
    const error = e as RequestError;
    // Menu yang sudah tampil tetap dipakai saat sinyal putus. Outlet yang dimatikan admin langsung ditutup.
    if (state.status !== 'ready' || error.status === 404)
      set({ status: 'error', message: error.message });
  }
}

const putOrders = (rows: any[]) => {
  const byId = new Map((state.tables.transactions ?? []).map((o) => [o.id, o]));
  for (const r of rows) byId.set(r.id, asOrder(r));
  const next = [...byId.values()];
  if (
    !state.ordersLoaded ||
    JSON.stringify(next) !== JSON.stringify(state.tables.transactions ?? [])
  )
    set({
      ordersLoaded: true,
      tables: { ...state.tables, transactions: next },
    });
  // Tanpa koneksi langsung, pembaruan tiap 30 detik tetap berjalan.
  watch().catch((e) => console.warn('[status]', e.message));
};

/** `openOnly` hanya menanyakan pesanan yang masih berjalan, karena riwayat yang selesai tidak berubah lagi. */
export async function loadOrders(openOnly = false) {
  const saved = getLocalTransactionIds();
  const finished = new Set(
    (state.tables.transactions ?? [])
      .filter((o) => !isOpenOrder(o))
      .map((o) => String(o.id)),
  );
  const ids = openOnly
    ? saved.filter((id) => !finished.has(String(id)))
    : saved;
  if (!ids.length) return set({ ordersLoaded: true });
  try {
    putOrders((await request(`orders?ids=${ids.slice(-30).join(',')}`)).orders);
  } catch (e) {
    console.warn('[pesanan]', (e as Error).message);
    set({ ordersLoaded: true });
  }
}

export const isOpenOrder = (o: any) =>
  o.status !== 'batal' &&
  (o.status === 'belum lunas' || o.kitchen_status !== 'diantarkan') &&
  Date.now() - Date.parse(o.date) < 86_400_000;

/** Koneksi langsung ke database sedang hidup, jadi pertanyaan berkala cukup sesekali. */
let live = false;
let lastAsk = 0;
const LIVE_POLL_MS = 5 * 60_000;
const watching = new Map<string, () => void>();
/** Mendengarkan dokumen status tiap pesanan yang masih berjalan. Isinya hanya status, tanpa data pelanggan. */
async function watch() {
  const open = new Set(
    (state.tables.transactions ?? [])
      .filter(isOpenOrder)
      .map((o) => String(o.id)),
  );
  for (const [id, stop] of watching)
    if (!open.has(id)) {
      stop();
      watching.delete(id);
    }
  const fresh = [...open].filter((id) => !watching.has(id));
  if (!fresh.length) return;
  for (const id of fresh) watching.set(id, () => {});
  const [{ doc, onSnapshot }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('@/lib/firebase'),
  ]);
  for (const id of fresh) {
    watching.set(
      id,
      onSnapshot(
        doc(db, 'self_order_status', id),
        (snap) => {
          const s = snap.data();
          const known = (state.tables.transactions ?? []).find(
            (o) => o.id === id,
          );
          if (
            s &&
            known &&
            (s.status !== known.status ||
              (s.kitchen_status ?? null) !== (known.kitchen_status ?? null))
          )
            void loadOrders(true);
          live = !snap.metadata.fromCache;
        },
        (e) => {
          live = false;
          console.warn('[status]', e.code);
        },
      ),
    );
  }
}

let started = false;
/** Menu diperbarui tiap menit, pesanan tiap 30 detik hanya bila koneksi langsung putus. */
export function startSync() {
  if (started) return;
  started = true;
  void loadMenu();
  void loadOrders();
  const visible = (work: () => void) => () => {
    if (document.visibilityState === 'visible') work();
  };
  setInterval(
    visible(() => void loadMenu()),
    60_000,
  );
  setInterval(
    visible(() => {
      if (!(state.tables.transactions ?? []).some(isOpenOrder)) return;
      if (live && navigator.onLine && Date.now() - lastAsk < LIVE_POLL_MS)
        return;
      lastAsk = Date.now();
      void loadOrders(true);
    }),
    30_000,
  );
  document.addEventListener(
    'visibilitychange',
    visible(() => {
      void loadMenu();
      void loadOrders(true);
    }),
  );
  // Kabar push kadang tiba lebih dulu daripada koneksi langsung yang baru bangun.
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.mooraStage) void loadOrders(true);
  });
}

const ATTEMPT_KEY = 'moora_percobaan';
/** Lebih lama dari ini, pesanan dengan isi yang sama dianggap memang pesanan baru. */
const ATTEMPT_MS = 15 * 60_000;
/**
 * Nomor pesanan tetap sama selama isinya sama, walau halaman dimuat ulang atau stoknya berubah. Jadi mencoba
 * lagi setelah sinyal putus mengembalikan pesanan yang sudah tercatat, bukan membuat yang kedua.
 */
function attemptFor(order: Omit<NewOrder, 'id'>): string {
  const content = attemptKey(currentOutlet(), order);
  try {
    const saved = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? 'null');
    if (saved?.content === content && Date.now() - saved.at < ATTEMPT_MS)
      return saved.id;
  } catch {
    // Catatan rusak dianggap belum ada.
  }
  const id = crypto.randomUUID();
  sessionStorage.setItem(
    ATTEMPT_KEY,
    JSON.stringify({ id, content, at: Date.now() }),
  );
  return id;
}

export async function placeOrder(
  order: Omit<NewOrder, 'id'>,
): Promise<ReturnType<typeof asOrder>> {
  const id = attemptFor(order);
  // Dicatat sebelum dikirim, supaya pesanan tetap muncul di Riwayat walau jawabannya hilang di jalan.
  saveLocalTransactionId(id);
  const { order: saved } = await sendOrder({ ...order, id }).catch(
    (e: RequestError) => {
      // Harga atau stok berubah saat pelanggan mengisi pesanan, jadi keranjangnya langsung diperbarui.
      if (e.status === 409) {
        priceStamp = Date.now();
        void loadMenu();
      }
      throw e;
    },
  );
  sessionStorage.removeItem(ATTEMPT_KEY);
  // Percobaan lama yang sudah dibatalkan tidak boleh dianggap pesanan baru.
  if (saved.status === 'batal') return placeOrder(order);
  putOrders([saved]);
  void loadMenu();
  return asOrder(saved);
}
export async function refreshPayment(id: string) {
  const { order, waiting } = await checkPayment(id);
  putOrders([order]);
  return { order: asOrder(order), waiting };
}
export async function cancelOrder(id: string, force = false) {
  const { order } = await sendCancel(id, force);
  putOrders([order]);
  void loadMenu();
  return asOrder(order);
}
