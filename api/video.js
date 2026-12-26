// Entrega o vídeo pelo próprio site: dentro da atividade, o Discord bloqueia outros endereços.
import { unpack } from './_discord.js';

export async function GET(request) {
  const url = unpack(new URL(request.url).searchParams), range = request.headers.get('range');
  if (!url) return new Response('Link vencido.', { status: 403 });
  const res = await fetch(url, { headers: range ? { range } : {}, signal: request.signal }).catch(() => null);
  if (!res?.ok || !/^(video|image)\//.test(res.headers.get('content-type') ?? '')) { await res?.body?.cancel(); return new Response('Não abriu.', { status: 502 }); }
  const headers = new Headers({ 'cache-control': 'private, max-age=21600', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' });
  for (const k of ['content-type', 'content-length', 'content-range', 'etag', 'last-modified']) if (res.headers.get(k)) headers.set(k, res.headers.get(k));
  return new Response(res.body, { status: res.status, headers });
}
