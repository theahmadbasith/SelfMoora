import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'moora_favorit';
const saved = new Map<string, string>();
let full = false;
vi.stubGlobal('localStorage', {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (full) throw new Error('QuotaExceededError');
    saved.set(key, value);
  },
});

/** Dimuat ulang tiap uji, seperti saat pelanggan membuka halamannya lagi. */
const load = async () => {
  vi.resetModules();
  return import('../src/customer/favorites');
};
const stored = () => JSON.parse(saved.get(KEY) ?? '[]');

beforeEach(() => {
  saved.clear();
  full = false;
});

describe('menu kesukaan', () => {
  it('yang terbaru di depan dan bisa dibatalkan', async () => {
    const { toggleFavorite } = await load();
    expect(toggleFavorite('kopi')).toBe(true);
    expect(toggleFavorite(7)).toBe(true);
    expect(stored()).toEqual(['7', 'kopi']);
    expect(toggleFavorite('kopi')).toBe(false);
    expect(stored()).toEqual(['7']);
  });
  it('tetap ada setelah halaman dibuka lagi', async () => {
    (await load()).toggleFavorite('kopi');
    // Ketukan kedua di kunjungan berikutnya berarti menghapus, bukan menambah ulang.
    expect((await load()).toggleFavorite('kopi')).toBe(false);
  });
  it('simpanan yang rusak dianggap kosong', async () => {
    saved.set(KEY, '{rusak');
    expect((await load()).toggleFavorite('teh')).toBe(true);
    saved.set(KEY, '{"a":1}');
    expect((await load()).toggleFavorite('teh')).toBe(true);
    expect(stored()).toEqual(['teh']);
  });
  it('penyimpanan penuh tidak menggagalkan ketukan', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    full = true;
    expect((await load()).toggleFavorite('teh')).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
