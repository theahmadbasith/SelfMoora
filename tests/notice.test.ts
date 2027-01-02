import { describe, expect, it } from 'vitest';
import { noticeFor } from '../shared/notice';

const at = (status: string, kitchenStatus?: string | null, pickup = true) =>
  noticeFor({ status, kitchenStatus, queue: 'A12', pickup });

describe('kabar untuk pelanggan', () => {
  it('menyebut nomor antrian di semua tahap', () => {
    for (const notice of [
      at('lunas', 'diproses'),
      at('lunas', 'dimasak'),
      at('lunas', 'siap'),
      at('batal'),
    ])
      expect(notice?.body).toContain('A12');
  });
  it('membedakan ambil sendiri dan diantar', () => {
    expect(at('lunas', 'siap', true)?.body).toContain('ambil di kasir');
    expect(at('lunas', 'siap', false)?.body).toContain('diantar ke meja');
  });
  it('mendahulukan pembatalan di atas tahap dapur', () => {
    expect(at('batal', 'siap')?.stage).toBe('batal');
  });
  it('mengabari siap walau belum dibayar', () => {
    expect(at('belum lunas', 'siap')?.stage).toBe('siap');
  });
  it('tidak mengabari pesanan yang baru masuk atau sudah selesai', () => {
    expect(at('belum lunas', 'pending')).toBeNull();
    expect(at('belum lunas', 'diproses')).toBeNull();
    expect(at('lunas', 'disiapkan')).toBeNull();
    expect(at('lunas', 'diantarkan')).toBeNull();
  });
});
