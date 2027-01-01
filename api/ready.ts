import { database } from '../server/firebase.js';
import { api, orderId } from '../server/http.js';
import { tellReady } from '../server/ready.js';

/** Dipanggil Moora POS atau halaman pelanggan. Tidak butuh login karena statusnya diperiksa ulang di database. */
const run = api({
  OPTIONS: async () => ({ ok: true }),
  POST: async (req) => ({
    sent: await tellReady(database(), orderId(req.body?.id)),
  }),
});
export default (req: any, res: any) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return run(req, res);
};
