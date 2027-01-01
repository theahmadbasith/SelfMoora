/**
 * Global Type Definitions — SelfOrder
 *
 * Mendeklarasikan tipe untuk library eksternal yang di-inject ke `window`
 * saat runtime, sehingga tidak perlu `@ts-expect-error`/`as any` di call site.
 *
 * PENTING: seluruh augmentasi harus DI DALAM `declare global { ... }`.
 * Interface di top-level berkas yang berisi `export` menjadi milik modul,
 * bukan global, sehingga `window.snap` dst. tidak akan terdaftar.
 */

export {};

declare global {
  interface Window {
    /**
     * Midtrans Snap — di-inject oleh script `snap.js`.
     * Docs: https://docs.midtrans.com/en/snap/integration-guide
     */
    snap?: {
      pay: (
        token: string,
        options: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        },
      ) => void;
    };

    /**
     * Flag untuk mencegah instance Snap ganda tampil bersamaan.
     */
    midtransSnapActive?: boolean;
  }

  /**
   * `NotificationOptions.vibrate` tersedia di sebagian browser tetapi belum
   * masuk ke `lib.dom.d.ts`. Kita tetap mendeklarasikannya di sini.
   */
  interface NotificationOptions {
    vibrate?: number | number[];
  }
}
