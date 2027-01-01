import { database } from '../server/firebase.js';
import { api, ApiError, orderId } from '../server/http.js';
import { syncPayments } from '../server/midtrans.js';
import { tellNewOrder } from '../server/push.js';
import { cancelOrder, createOrder, publicOrder } from '../server/orders.js';

/** ID pesanan adalah UUID acak yang hanya diketahui pemesannya. */
export default api({
  GET: async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ids = [
      ...new Set(
        String(req.query?.ids ?? '')
          .split(',')
          .filter(Boolean),
      ),
    ]
      .slice(0, 30)
      .map(orderId);
    if (!ids.length) return { orders: [] };
    const db = database();
    const docs = await db.getAll(
      ...ids.map((id) => db.doc(`transactions/${id}`)),
    );
    return {
      orders: docs
        .filter((d) => d.exists && d.get('source') === 'self_order')
        .map((d) => publicOrder({ ...d.data()!, id: d.id })),
    };
  },
  POST: async (req) => {
    const db = database();
    const { action } = req.body ?? {};
    if (action === 'create') {
      // Pesanan online dikabarkan setelah pembayarannya masuk; lihat server/midtrans.ts.
      return {
        order: publicOrder(
          await createOrder(db, req.body, async (order) => {
            if (order.payment_channel !== 'online')
              await tellNewOrder(db, order);
          }),
        ),
      };
    }
    const id = orderId(req.body?.id);
    if (action === 'cancel') {
      const { order, waiting } = await syncPayments(db, id);
      if (order.status === 'lunas' || order.payments?.length)
        return { order: publicOrder(order) };
      if (waiting && req.body.force !== true)
        throw new ApiError(
          409,
          'Pembayaran masih menunggu. Selesaikan atau batalkan dari Riwayat.',
        );
      return { order: publicOrder(await cancelOrder(db, id)) };
    }
    if (action === 'token') {
      const token = String(req.body.token ?? '');
      if (!/^[\w:-]{20,400}$/.test(token))
        throw new ApiError(400, 'Token tidak valid.');
      if (
        (await db.doc(`transactions/${id}`).get()).get('source') !==
        'self_order'
      )
        throw new ApiError(404, 'Pesanan tidak ditemukan.');
      await db.doc(`self_order_private/${id}`).set({ token }, { merge: true });
      return { ok: true };
    }
    throw new ApiError(400, 'Permintaan tidak dikenal.');
  },
});
