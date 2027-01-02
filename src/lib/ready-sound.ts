/**
 * Suara kabar pesanan. Browser menolak suara sebelum halaman disentuh, jadi sentuhan pertama dipakai untuk membuka
 * izinnya. Suara dimuat ke memori supaya langsung berbunyi walau jaringannya putus.
 */
const FILES = ['/notif.mp3', '/siap.mp3'];
const GAP_MS = 5_000;

let context: AudioContext | null = null;
let sounds: Promise<AudioBuffer[]> | null = null;
let playing: AudioBufferSourceNode[] = [];
let last = 0;

const load = (audio: AudioContext) =>
  (sounds ??= Promise.all(
    FILES.map(async (file) =>
      audio.decodeAudioData(await (await fetch(file)).arrayBuffer()),
    ),
  ).catch((error) => {
    sounds = null;
    throw error;
  }));

function unlock() {
  const Audio =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Audio) return;
  context ??= new Audio();
  // Safari membekukan suara lagi setelah layar terkunci, jadi dibangunkan pada tiap sentuhan.
  if (context.state !== 'running') void context.resume().catch(() => undefined);
  void load(context).catch((error) =>
    console.warn('[suara] belum dimuat:', (error as Error).message),
  );
}

export function startReadySound(): () => void {
  const events = ['pointerdown', 'keydown'] as const;
  events.forEach((name) =>
    document.addEventListener(name, unlock, { passive: true }),
  );
  return () =>
    events.forEach((name) => document.removeEventListener(name, unlock));
}

export function stopReadySound(): void {
  playing.forEach((source) => source.stop());
  playing = [];
}

/** Memutar bunyi lonceng lalu ucapan. Mengembalikan false bila browser belum mengizinkan suara. */
export async function playReadySound(): Promise<boolean> {
  if (!context || Date.now() - last < GAP_MS) return false;
  last = Date.now();
  if (context.state !== 'running')
    await context.resume().catch(() => undefined);
  if (context.state !== 'running') return false;
  const audio = context;
  const buffers = await load(audio).catch(() => []);
  stopReadySound();
  let start = audio.currentTime;
  playing = buffers.map((buffer) => {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start(start);
    start += buffer.duration;
    return source;
  });
  return playing.length > 0;
}
