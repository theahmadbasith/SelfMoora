import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import {
  isOnline,
  orderTotals,
  splitAmounts,
  type Method,
  type PriceLine,
} from '../shared/pricing.js';
import { DINE_IN, TAKEAWAY, isQueue } from '../shared/place.js';
import { phoneKey, validPhone } from '../shared/phone.js';
import {
  methodsFor,
  outletMenu,
  outletTables,
  priceRules,
  servingOutlet,
  storeSettings,
  timedMenu,
  voucherActive,
  type Row,
} from './catalog.js';
import { ApiError, docId, orderId, text } from './http.js';
import { inTurn } from './turn.js';

const JAKARTA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

interface WantedItem {
  productId: string;
  quantity: number;
  variants: { groupName: string; optionName: string }[];
  notes: string;
}

function readItems(raw: unknown): WantedItem[] {
  if (!Array.isArray(raw) || !raw.length)
    throw new ApiError(400, 'Keranjang masih kosong.');
  if (raw.length > 50)
    throw new ApiError(400, 'Maksimal 50 baris dalam satu pesanan.');
  return raw.map((i) => {
    const quantity = Number(i?.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)
      throw new ApiError(400, 'Jumlah menu tidak valid.');
    const variants = Array.isArray(i.variants)
      ? i.variants.slice(0, 30).map((v: any) => ({
          groupName: String(v?.groupName ?? ''),
          optionName: String(v?.optionName ?? ''),
        }))
      : [];
    return {
      productId: docId(i.productId, 'Menu tidak valid.'),
      quantity,
      variants,
      notes: text(i.notes, 200),
    };
  });
}

/** Harga varian selalu dari database, bukan dari pelanggan. */
function readVariants(product: DocumentData, wanted: WantedItem['variants']) {
  const groups: any[] = Array.isArray(product.variants) ? product.variants : [];
  const chosen = wanted.map((w) => {
    const option = groups
      .find((g) => g.name === w.groupName)
      ?.options?.find((o: any) => o.name === w.optionName);
    if (!option)
      throw new ApiError(
        409,
        `Pilihan ${w.optionName} untuk ${product.name} sudah tidak ada. Muat ulang menu.`,
      );
    return {
      groupName: w.groupName,
      optionName: w.optionName,
      price: Number(option.price) || 0,
    };
  });
  for (const g of groups) {
    const count = new Set(
      chosen.filter((c) => c.groupName === g.name).map((c) => c.optionName),
    ).size;
    if (g.required && !count)
      throw new ApiError(400, `Pilih ${g.name} untuk ${product.name}.`);
    if (g.type === 'single' && count > 1)
      throw new ApiError(
        400,
        `Pilih satu ${g.name} saja untuk ${product.name}.`,
      );
  }
  if (
    new Set(chosen.map((c) => `${c.groupName}|${c.optionName}`)).size !==
    chosen.length
  )
    throw new ApiError(400, 'Pilihan menu tidak valid.');
  return chosen;
}

const mirror = (tx: Transaction, db: Firestore, o: DocumentData) =>
  tx.set(db.doc(`self_order_status/${o.id}`), {
    outlet_id: o.outlet_id,
    status: o.status,
    kitchen_status: o.kitchen_status ?? null,
    updated_at: FieldValue.serverTimestamp(),
  });

/** `onCreated` hanya dipanggil untuk pesanan yang benar-benar baru, bukan kiriman ulang. */
export async function createOrder(
  db: Firestore,
  body: any,
  onCreated?: (order: DocumentData) => Promise<unknown>,
) {
  const id = orderId(body?.id);
  const wanted = readItems(body.items);
  const outlet = await servingOutlet(
    db,
    docId(body.outletId, 'Outlet tidak valid.'),
  );
  if (outlet.self_order_open === false)
    throw new ApiError(
      409,
      'Outlet sedang tidak menerima pesanan. Silakan pesan di kasir.',
    );
  const name = text(body.customerName, 60);
  if (!name) throw new ApiError(400, 'Nama pemesan wajib diisi.');
  const ask = outlet.ask_whatsapp ?? 'tidak';
  const phone = ask === 'tidak' ? '' : text(body.whatsapp, 25);
  if (ask === 'wajib' && !phone)
    throw new ApiError(400, 'Nomor WhatsApp wajib diisi.');
  if (phone && !validPhone(phone))
    throw new ApiError(400, 'Nomor WhatsApp belum benar.');

  const ids = [...new Set(wanted.map((w) => w.productId))];
  const code = text(body.voucherCode, 40).toUpperCase();
  const [store, methods, categories, vouchers, anyMenu, rules] =
    await Promise.all([
      storeSettings(db),
      methodsFor(db, outlet),
      db.collection('categories').get(),
      code ? db.collection('vouchers').get() : null,
      db
        .collection('outlet_products')
        .where('outlet_id', '==', outlet.id)
        .limit(1)
        .get(),
      priceRules(db),
    ]);
  const table = text(body.table, 80) || TAKEAWAY;
  // Outlet antrian tidak memakai nomor meja, jadi hanya mengenal makan di tempat atau bawa pulang.
  if (
    table !== TAKEAWAY &&
    !(isQueue(outlet.service_mode)
      ? table === DINE_IN
      : outletTables(outlet, store).includes(table))
  )
    throw new ApiError(
      409,
      'Meja tidak terdaftar. Pindai ulang QR di meja Anda.',
    );
  const voucher = code
    ? vouchers!.docs
        .map((d) => d.data())
        .find((v) => String(v.code).toUpperCase() === code && voucherActive(v))
    : null;
  if (code && !voucher)
    throw new ApiError(409, 'Kode promo sudah tidak berlaku.');
  const splitting = Array.isArray(body.split) && body.split.length > 0;
  if (splitting && outlet.split_bill_enabled === false)
    throw new ApiError(409, 'Split bill tidak tersedia di outlet ini.');
  const method: Row | null = splitting
    ? null
    : (methods.find((m) => m.id === String(body.methodId)) ??
      (methods.length
        ? null
        : ({
            id: 'tunai',
            name: 'Bayar di kasir',
            category: 'tunai',
            provider: 'manual',
          } as Row)));
  if (!splitting && !method)
    throw new ApiError(
      409,
      'Metode pembayaran tidak tersedia. Pilih metode lain.',
    );

  const usesOutletStock = !anyMenu.empty;
  const skip = new Set(
    categories.docs
      .filter((d) => d.get('needs_kitchen') === false)
      .map((d) => d.id),
  );

  let created = false;
  const saved = await inTurn(
    db,
    outlet.id,
    async (tx): Promise<DocumentData> => {
      const ref = db.doc(`transactions/${id}`);
      const existing = await tx.get(ref);
      // Pengiriman ulang karena sinyal putus mengembalikan pesanan yang sama.
      created = !existing.exists;
      if (existing.exists) return { ...existing.data()!, id };
      const now = new Date();
      const date = JAKARTA.format(now);
      const counterRef = db.doc(`self_order_counters/${outlet.id}_${date}`);
      const counter = await tx.get(counterRef);
      const productDocs = await tx.getAll(
        ...ids.map((p) => db.doc(`products/${p}`)),
      );
      const settingDocs = usesOutletStock
        ? await tx.getAll(
            ...ids.map((p) => db.doc(`outlet_products/${outlet.id}_${p}`)),
          )
        : [];
      const products = productDocs
        .filter((d) => d.exists)
        .map((d) => ({ ...d.data(), id: d.id }) as Row);
      const settings = settingDocs
        .filter((d) => d.exists)
        .map((d) => ({ ...d.data(), id: d.id }) as Row);
      if (usesOutletStock && settings.length < ids.length)
        throw new ApiError(
          409,
          'Ada menu yang sudah tidak dijual. Muat ulang menu.',
        );
      const menu = new Map(
        timedMenu(
          outletMenu(products, settings, outlet),
          rules,
          outlet.id,
          now,
        ).map((p) => [p.id, p]),
      );

      const need = new Map<string, number>();
      const items = wanted.map((w) => {
        const p = menu.get(w.productId);
        if (!p)
          throw new ApiError(
            409,
            'Ada menu yang sudah tidak dijual. Muat ulang menu.',
          );
        const variants = readVariants(p, w.variants);
        const extra = variants.reduce((sum, v) => sum + v.price, 0);
        if (p.track_stock !== false)
          need.set(p.id, (need.get(p.id) ?? 0) + w.quantity);
        const price = Number(p.price) || 0;
        return {
          product_id: p.id,
          product_name: p.name,
          quantity: w.quantity,
          price,
          hpp: Number(p.hpp) || 0,
          subtotal: (price + extra) * w.quantity,
          discount_type: null,
          discount_value: 0,
          discount_amount: 0,
          selected_variants: variants,
          notes: w.notes || null,
          track_stock: p.track_stock !== false,
        };
      });
      for (const [productId, quantity] of need) {
        const p = menu.get(productId)!;
        const left = Number(p.stock) || 0;
        if (left < quantity)
          throw new ApiError(
            409,
            left > 0
              ? `Stok ${p.name} tinggal ${left}.`
              : `${p.name} sudah habis.`,
          );
      }

      const lines: PriceLine[] = items.map((i) => ({
        productId: i.product_id,
        quantity: i.quantity,
        price: i.price,
        variants: i.subtotal / i.quantity - i.price,
      }));
      const rule = voucher
        ? {
            type: voucher.type,
            value: Number(voucher.value),
            applicableProductIds: voucher.applicable_product_ids,
            minSpend: voucher.min_spend,
            maxDiscount: voucher.max_discount,
          }
        : null;
      const sum = orderTotals(
        lines,
        rule,
        {
          enableTax: store?.enable_tax === true,
          taxPercentage: store?.tax_percentage,
        },
        method as Method | null,
      );
      if (
        Number.isFinite(Number(body.expectedTotal)) &&
        Number(body.expectedTotal) !== sum.total
      )
        throw new ApiError(
          409,
          'Harga baru saja berubah. Periksa lagi keranjang Anda.',
        );
      const split = splitting
        ? splitAmounts(
            sum.total,
            body.split.map((s: any) => s?.amount),
          )
        : null;
      if (splitting && !split)
        throw new ApiError(
          400,
          'Pembagian tagihan tidak sesuai dengan total. Atur ulang.',
        );

      // Huruf W membedakannya dari nomor antrian buatan perangkat kasir.
      const queue = (Number(counter.get('last')) || 0) + 1;
      // Split bill dengan bagian tunai perlu diketahui kasir sejak awal.
      const channel = splitting
        ? body.split.some((p: any) => p?.method === 'tunai')
          ? 'kasir'
          : 'online'
        : isOnline(method as Method | null)
          ? 'online'
          : method!.category === 'tunai'
            ? 'kasir'
            : 'manual';
      const label = splitting
        ? `Split bill ${split!.length} orang`
        : method!.name;
      const order: DocumentData = {
        id,
        outlet_id: outlet.id,
        outlet_name: outlet.name,
        brand_id: outlet.brand_id ?? null,
        source: 'self_order',
        revision: 1,
        business_date: date,
        date: now.toISOString(),
        receipt_number: [
          String(outlet.code || 'MOORA')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, ''),
          date.replace(/-/g, '').slice(2),
          'WEB',
          id.slice(0, 5).toUpperCase(),
        ].join('-'),
        queue_number: `W${queue}`,
        subtotal: sum.subtotal,
        discount_type: voucher?.type ?? null,
        discount_value: Number(voucher?.value) || 0,
        discount_amount: sum.discount,
        voucher_code: voucher?.code ?? null,
        tax_and_service: sum.tax + sum.adminFee,
        tax_amount: sum.tax,
        admin_fee: sum.adminFee,
        total: sum.total,
        profit:
          items.reduce(
            (total, i) => total + i.subtotal - i.hpp * i.quantity,
            0,
          ) - sum.discount,
        payment_method_id: method?.id ?? 'split',
        payment_method_name: label,
        payment_channel: channel,
        payment_amount: 0,
        payments: [],
        change: 0,
        split: split
          ? split.map((amount, i) => ({
              amount,
              method: body.split[i]?.method === 'tunai' ? 'tunai' : 'qris',
            }))
          : null,
        status: 'belum lunas',
        kitchen_status: 'pending',
        needs_kitchen: items.some(
          (i) => !skip.has(String(menu.get(i.product_id)!.category_id)),
        ),
        customer_name: name,
        whatsapp: phone ? phoneKey(phone) : null,
        table_number: table,
        remarks: null,
        cashier_name: 'Self Order',
        cashier_id: null,
        opened_at: now.toISOString(),
        closed_at: null,
        items,
        updated_at: FieldValue.serverTimestamp(),
      };
      tx.create(ref, order);
      tx.set(counterRef, { last: queue, outlet_id: outlet.id, date });
      mirror(tx, db, order);
      for (const [productId, quantity] of need)
        tx.update(
          db.doc(
            usesOutletStock
              ? `outlet_products/${outlet.id}_${productId}`
              : `products/${productId}`,
          ),
          { stock: FieldValue.increment(-quantity) },
        );
      return order;
    },
  );
  if (created) await onCreated?.(saved);
  return saved;
}

export interface Payment {
  ref: string;
  split: number;
  amount: number;
  method: string;
}

/** Mencatat pembayaran yang sudah dipastikan ke Midtrans. Aman dipanggil berkali-kali untuk pembayaran yang sama. */
export async function recordPayment(
  db: Firestore,
  id: string,
  payment: Payment,
) {
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`transactions/${id}`);
    const order = (await tx.get(ref)).data();
    if (!order) throw new ApiError(404, 'Pesanan tidak ditemukan.');
    const payments: any[] = Array.isArray(order.payments) ? order.payments : [];
    if (payments.some((p) => p.ref === payment.ref)) return order;
    const now = new Date().toISOString();
    const next: DocumentData = {
      payments: [
        ...payments,
        {
          method_id: order.payment_method_id,
          method_name: payment.method,
          amount: payment.amount,
          date: now,
          ref: payment.ref,
          split: payment.split,
        },
      ],
      payment_amount: (Number(order.payment_amount) || 0) + payment.amount,
      revision: (order.revision ?? 0) + 1,
      updated_at: FieldValue.serverTimestamp(),
    };
    if (order.status === 'batal')
      next.remarks =
        `DIBAYAR SETELAH DIBATALKAN, kembalikan dananya. ${order.remarks ?? ''}`.trim();
    else if (order.status === 'lunas')
      next.remarks =
        `DIBAYAR DUA KALI, periksa dan kembalikan kelebihannya. ${order.remarks ?? ''}`.trim();
    else if (
      order.status === 'belum lunas' &&
      next.payment_amount >= order.total
    ) {
      Object.assign(next, {
        status: 'lunas',
        closed_at: now,
        kitchen_status:
          order.kitchen_status === 'pending'
            ? 'diproses'
            : order.kitchen_status,
      });
      tx.set(
        db.doc(`daily_stats/${order.outlet_id}_${order.business_date}`),
        {
          outlet_id: order.outlet_id,
          date: order.business_date,
          total: FieldValue.increment(order.total),
          profit: FieldValue.increment(order.profit),
          count: FieldValue.increment(1),
          void_count: FieldValue.increment(0),
        },
        { merge: true },
      );
    }
    tx.update(ref, next);
    mirror(tx, db, { ...order, ...next });
    return { ...order, ...next };
  });
}

/** Pelanggan hanya bisa membatalkan pesanan yang belum dibayar dan belum dikerjakan. */
export async function cancelOrder(
  db: Firestore,
  id: string,
  reason = 'Dibatalkan pelanggan',
) {
  const first = (await db.doc(`transactions/${id}`).get()).data();
  if (!first || first.source !== 'self_order')
    throw new ApiError(404, 'Pesanan tidak ditemukan.');
  const own = !(
    await db
      .collection('outlet_products')
      .where('outlet_id', '==', first.outlet_id)
      .limit(1)
      .get()
  ).empty;
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`transactions/${id}`);
    const order = (await tx.get(ref)).data()!;
    if (order.status === 'batal') return order;
    if (
      order.status !== 'belum lunas' ||
      order.kitchen_status !== 'pending' ||
      order.payments?.length
    )
      throw new ApiError(
        409,
        'Pesanan sudah diproses. Hubungi kasir untuk membatalkannya.',
      );
    const back = new Map<string, number>();
    for (const i of order.items)
      if (i.track_stock !== false)
        back.set(i.product_id, (back.get(i.product_id) ?? 0) + i.quantity);
    const stock = back.size
      ? await tx.getAll(
          ...[...back.keys()].map((p) =>
            db.doc(
              own ? `outlet_products/${order.outlet_id}_${p}` : `products/${p}`,
            ),
          ),
        )
      : [];
    const now = new Date().toISOString();
    const next = {
      status: 'batal',
      void_reason: reason,
      voided_by: 'Self order',
      voided_at: now,
      revision: (order.revision ?? 0) + 1,
      updated_at: FieldValue.serverTimestamp(),
    };
    tx.update(ref, next);
    mirror(tx, db, { ...order, ...next });
    [...back.values()].forEach((quantity, i) => {
      if (stock[i].exists)
        tx.update(stock[i].ref, { stock: FieldValue.increment(quantity) });
    });
    tx.set(
      db.doc(`daily_stats/${order.outlet_id}_${order.business_date}`),
      {
        outlet_id: order.outlet_id,
        date: order.business_date,
        total: FieldValue.increment(0),
        profit: FieldValue.increment(0),
        count: FieldValue.increment(0),
        void_count: FieldValue.increment(1),
      },
      { merge: true },
    );
    return { ...order, ...next };
  });
}

/** Salinan untuk pelanggan, tanpa HPP, laba, nomor WhatsApp, dan data kasir. */
export function publicOrder(order: DocumentData) {
  const {
    profit: _profit,
    cashier_id: _cashier,
    updated_at: _updated,
    voided_by: _by,
    brand_id: _brand,
    whatsapp: _phone,
    items = [],
    ...rest
  } = order;
  return {
    ...rest,
    items: items.map(({ hpp: _hpp, track_stock: _track, ...i }: any) => i),
  };
}
