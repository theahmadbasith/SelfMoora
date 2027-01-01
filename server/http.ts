export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Work = (req: any, res: any) => Promise<unknown>;

/** Satu bentuk jawaban untuk semua fungsi: data apa adanya, atau `{ error }` berbahasa Indonesia. */
export function api(methods: Record<string, Work>) {
  return async (req: any, res: any) => {
    const work = methods[req.method];
    if (!work) {
      res.setHeader('Allow', Object.keys(methods));
      return res.status(405).json({ error: 'Metode tidak didukung.' });
    }
    if (req.method !== 'GET') res.setHeader('Cache-Control', 'no-store');
    try {
      if (typeof req.body === 'string') {
        try {
          req.body = JSON.parse(req.body);
        } catch {
          throw new ApiError(400, 'Data tidak valid.');
        }
      }
      const result = await work(req, res);
      return res.status(200).json(result ?? { ok: true });
    } catch (e) {
      res.setHeader('Cache-Control', 'no-store');
      res.removeHeader('Vercel-CDN-Cache-Control');
      if (e instanceof ApiError)
        return res.status(e.status).json({ error: e.message });
      console.error('[api]', e);
      return res
        .status(500)
        .json({ error: 'Server sedang bermasalah. Coba lagi.' });
    }
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function orderId(value: unknown): string {
  const id = String(value ?? '').toLowerCase();
  if (!UUID.test(id)) throw new ApiError(400, 'Nomor pesanan tidak valid.');
  return id;
}
export function docId(value: unknown, message: string): string {
  const id = String(Array.isArray(value) ? value[0] : (value ?? '')).trim();
  if (!id || id.length > 200 || id.includes('/') || /^\.+$/.test(id))
    throw new ApiError(400, message);
  return id;
}
export const text = (value: unknown, max: number) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
