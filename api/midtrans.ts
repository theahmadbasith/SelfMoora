import { database } from '../server/firebase.js';
import { api, orderId } from '../server/http.js';
import { syncPayments, verifyNotice } from '../server/midtrans.js';

/** Dipanggil Midtrans. Pembayaran tetap tercatat walau pelanggan menutup browsernya. */
export default api({
  POST: async (req) => {
    const db = database();
    await syncPayments(db, orderId(await verifyNotice(db, req.body)));
    return { ok: true };
  },
});
