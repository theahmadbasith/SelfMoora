import { createHash } from 'node:crypto';
import {
  outletTables,
  servingOutlet,
  storeSettings,
} from '../server/catalog.js';
import { database } from '../server/firebase.js';
import { api, ApiError, docId, text } from '../server/http.js';
import { tellStaff } from '../server/push.js';
import { placeText } from '../shared/place.js';

/** Satu dokumen per meja, paling sering sekali semenit, supaya kasir tidak dibanjiri panggilan. */
export default api({
  POST: async (req) => {
    const db = database();
    const [outlet, store] = await Promise.all([
      servingOutlet(db, docId(req.body?.outletId, 'Outlet tidak valid.')),
      storeSettings(db),
    ]);
    const table = text(req.body.table, 80);
    if (!outletTables(outlet, store).includes(table))
      throw new ApiError(
        409,
        'Meja tidak terdaftar. Pindai ulang QR di meja Anda.',
      );
    const ref = db.doc(
      `waiter_calls/${createHash('sha256').update(`${outlet.id}|${table}`).digest('hex').slice(0, 32)}`,
    );
    const last = (await ref.get()).get('created_at');
    if (last && Date.now() - Date.parse(last) < 60_000) return { ok: true };
    await ref.set({
      outlet_id: outlet.id,
      table,
      created_at: new Date().toISOString(),
    });
    await tellStaff(db, outlet.id, {
      kind: 'pelayan',
      tag: ref.id,
      url: '/admin/orders',
      title: 'Panggilan pelayan',
      body: `${placeText(table)} membutuhkan bantuan`,
    });
    return { ok: true };
  },
});
