import {
  publicMenu,
  servingOutlet,
  servingOutlets,
  storeSettings,
} from '../server/catalog.js';
import { database } from '../server/firebase.js';
import { api, docId } from '../server/http.js';

/** Tanpa `outlet`: daftar outlet yang melayani. Dengan `outlet`: menu lengkapnya. */
export default api({
  GET: async (req, res) => {
    const db = database();
    // Hanya CDN yang menyimpan. Browser selalu meminta ulang agar harga dan stok tidak tertinggal.
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader(
      'Vercel-CDN-Cache-Control',
      'public, s-maxage=10, stale-while-revalidate=30',
    );
    if (req.query?.outlet)
      return publicMenu(
        db,
        await servingOutlet(db, docId(req.query.outlet, 'Outlet tidak valid.')),
      );
    const [outlets, store] = await Promise.all([
      servingOutlets(db),
      storeSettings(db),
    ]);
    return {
      store: { name: store?.store_name ?? 'Moora', logo: store?.logo ?? '' },
      outlets: outlets.map((o) => ({
        id: o.id,
        name: o.name,
        address: o.address ?? '',
      })),
    };
  },
});
