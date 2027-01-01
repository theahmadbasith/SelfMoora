import { database } from '../server/firebase.js';
import { api, orderId } from '../server/http.js';
import { startPayment, syncPayments } from '../server/midtrans.js';
import { publicOrder } from '../server/orders.js';

export default api({
  POST: async (req) => {
    const db = database();
    const id = orderId(req.body?.id);
    if (req.body.action === 'check') {
      const { order, waiting } = await syncPayments(db, id);
      return { order: publicOrder(order), waiting };
    }
    const split =
      Number.isInteger(req.body.split) && req.body.split > 0
        ? req.body.split
        : 0;
    return startPayment(
      db,
      id,
      split,
      req.body.channel ? String(req.body.channel) : null,
      `https://${req.headers.host}/api/midtrans`,
    );
  },
});
