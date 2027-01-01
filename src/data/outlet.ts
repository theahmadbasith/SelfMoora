const KEY = 'moora_outlet';

/** QR meja membawa `?outlet=`. Kunjungan berikutnya memakai outlet terakhir. */
export function currentOutlet(): string | null {
  const fromUrl = new URLSearchParams(window.location.search)
    .get('outlet')
    ?.trim();
  const saved = localStorage.getItem(KEY);
  if (fromUrl && fromUrl !== saved) {
    // Keranjang dan meja milik outlet lama tidak berlaku di outlet baru.
    localStorage.removeItem('moora_cart');
    localStorage.removeItem('moora_tableNumber');
    localStorage.setItem(KEY, fromUrl);
  }
  return fromUrl || saved;
}

export function chooseOutlet(id: string | null) {
  const url = new URL(window.location.href);
  url.searchParams.delete('table');
  url.searchParams.delete('view');
  if (id) url.searchParams.set('outlet', id);
  else {
    url.searchParams.delete('outlet');
    for (const key of [KEY, 'moora_cart', 'moora_tableNumber'])
      localStorage.removeItem(key);
  }
  window.location.assign(url.toString());
}
