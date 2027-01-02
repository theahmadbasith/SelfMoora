# Moora Self Order

Web pemesanan untuk pelanggan Moora. Pelanggan memindai QR di meja, memilih menu outlet tersebut, membayar, lalu memantau pesanannya. Pesanan langsung masuk ke kasir dan dapur di [Moora POS](https://github.com/theahmadbasith/Moora).

## Cara kerja

- Alamat QR: `https://self-moora.vercel.app/?outlet=<id outlet>&table=<Area - Meja>`. QR dicetak dari Moora POS, menu **Self Order > Meja & QR**.
- Web hanya melayani outlet yang self ordernya diaktifkan admin. Menu, harga, stok, meja, banner, dan tema mengikuti pengaturan outlet itu.
- Browser pelanggan tidak membaca database secara langsung, kecuali dokumen status pesanannya sendiri. Semua lewat fungsi di `api/`.
- Harga, diskon, pajak, dan stok dihitung ulang di server. Status lunas hanya berasal dari Midtrans, bukan dari browser.

| Folder | Isi |
| --- | --- |
| `api/` | Titik masuk fungsi Vercel |
| `server/` | Katalog, pesanan, pembayaran, kabar pelanggan |
| `shared/` | Rumus harga untuk layar dan server |
| `src/data/` | Pengambilan dan penyimpanan data di layar |
| `src/customer/` | Halaman pelanggan |
| `tests/` | Tes rumus harga dan tes server dengan emulator Firestore |

## Memasang di Vercel

1. Hubungkan repo ini ke proyek Vercel.
2. Isi environment variable sesuai `.env.example`. Variabel tanpa awalan `VITE_` adalah rahasia server. Jangan pernah menambahkan awalan itu pada kunci rahasia, karena isinya akan terbuka di browser.
3. Di Moora POS, isi alamat web ini di **Self Order > Pengaturan**.

Alamat pemberitahuan Midtrans dikirim otomatis pada tiap pembayaran (`/api/midtrans`).

## Kabar untuk pelanggan

Pelanggan yang mengizinkan notifikasi dikabari saat pembayarannya diterima, pesanannya dimasak, siap, atau dibatalkan, walau halamannya sudah ditutup. Kasir dan dapur memicunya lewat `/api/ready`; server membaca sendiri tahap pesanannya dan mengirim tiap tahap satu kali. Butuh `FIREBASE_SERVICE_ACCOUNT` dan `VITE_VAPID_PUBLIC_KEY`.

Saat halaman ditutup, bunyinya memakai bunyi notifikasi perangkat karena browser tidak mengizinkan suara sendiri. Di iPhone, halaman harus ditambahkan ke Layar Utama dulu.

## Pengembangan

```bash
npm ci
npm run dev          # web dan fungsi api di http://localhost:8080
npm run typecheck
npm run lint
npm test             # rumus harga
npm run test:server  # butuh Java 21, memakai emulator Firestore
npm run test:e2e     # alur pelanggan di browser, hasil gambar di hasil-e2e/
npm run build
```

`npm run dev` memakai database dari `.env`. Untuk mencoba tanpa menyentuh data asli, jalankan emulator dan isi `FIRESTORE_EMULATOR_HOST`.
