import { publicVoucher, voucherActive } from '../server/catalog.js';
import { database } from '../server/firebase.js';
import { api, ApiError, text } from '../server/http.js';

export default api({
  POST: async (req) => {
    const code = text(req.body?.code, 40).toUpperCase();
    if (!code) throw new ApiError(400, 'Masukkan kode promo.');
    const found = (await database().collection('vouchers').get()).docs.find(
      (d) => String(d.get('code')).toUpperCase() === code,
    );
    if (!found) throw new ApiError(404, 'Kode promo tidak ditemukan.');
    if (!voucherActive(found.data()))
      throw new ApiError(409, 'Kode promo sudah tidak berlaku.');
    return { voucher: publicVoucher({ ...found.data(), id: found.id }) };
  },
});
