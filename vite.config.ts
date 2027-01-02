import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Menjalankan fungsi di `api/` saat `npm run dev`, dengan cara panggil yang sama seperti di Vercel. */
const localApi = (): Plugin => ({
  name: 'api-lokal',
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://lokal');
      const name = url.pathname.slice(1);
      if (!/^[a-z]+$/.test(name)) {
        res.statusCode = 404;
        return res.end();
      }
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const answer = Object.assign(res, {
        status(code: number) {
          res.statusCode = code;
          return answer;
        },
        json(data: unknown) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
          return answer;
        },
      });
      try {
        const { default: run } = await server.ssrLoadModule(`/api/${name}.ts`);
        await run(
          Object.assign(req, {
            query: Object.fromEntries(url.searchParams),
            body: Buffer.concat(chunks).toString() || undefined,
          }),
          answer,
        );
      } catch (e) {
        console.error(e);
        answer
          .status(500)
          .json({ error: 'Fungsi lokal gagal. Lihat terminal.' });
      }
    });
  },
});

/** Gambar pratinjau link harus memakai alamat lengkap, karena WhatsApp mengabaikan alamat relatif. */
const linkPreview = (env: Record<string, string>): Plugin => ({
  name: 'pratinjau-link',
  transformIndexHtml(html) {
    const host = env.VERCEL_PROJECT_PRODUCTION_URL;
    const origin = env.VITE_SELF_ORDER_URL || (host ? `https://${host}` : '');
    return html.replaceAll('%ALAMAT%', origin.replace(/\/+$/, ''));
  },
});

export default defineConfig(({ mode, command }) => {
  if (command === 'serve')
    Object.assign(process.env, {
      ...loadEnv(mode, process.cwd(), ''),
      ...process.env,
    });
  return {
    server: { host: '::', port: 8080 },
    plugins: [
      react(),
      localApi(),
      linkPreview({
        ...loadEnv(mode, process.cwd(), ''),
        ...process.env,
      } as Record<string, string>),
    ],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (
              /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(
                id,
              )
            )
              return 'react';
            if (id.includes('/node_modules/@radix-ui/')) return 'radix';
            return undefined;
          },
        },
      },
    },
  };
});
