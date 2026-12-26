// Grade da TV. Todo mundo parte do mesmo ponto (qual corte e quando ele começou) e calcula o resto pelo relógio.
export const PAUSE = 0.6; // respiro entre um corte e outro, em segundos
const long = (c) => c.tempo + PAUSE;
export const total = (list) => list.reduce((n, c) => n + long(c), 0);
// O que está no ar em um instante (ms). from: { id, desde }. inicio diz quando esse corte começou.
export function onAir(list, now, from = {}) {
  if (!list.length) return null;
  const first = Math.max(0, list.findIndex((c) => c.id === from.id)), desde = from.desde ?? 0, past = (now - desde) / 1000;
  if (past < 0) return { index: first, at: 0, left: long(list[first]) - past, inicio: desde, espera: -past };
  const lap = total(list);
  let start = Math.floor(past / lap) * lap, at = past - start;
  for (let k = 0; k < list.length; k++) {
    const index = (first + k) % list.length, c = list[index];
    if (at < long(c)) return { index, at: Math.min(at, c.tempo), left: long(c) - at, inicio: Math.round(desde + start * 1000), espera: 0 };
    at -= long(c);
    start += long(c);
  }
  return { index: first, at: 0, left: long(list[first]), inicio: Math.round(desde + start * 1000), espera: 0 };
}
// Próximos cortes, com a hora em que cada um entra.
export function guide(list, now, count = 6, from = {}) {
  const live = onAir(list, now, from), out = [];
  if (!live) return out;
  let when = now + live.left * 1000;
  for (let k = 1; k <= Math.min(count, list.length - 1); k++) { const index = (live.index + k) % list.length; out.push({ index, when }); when += long(list[index]) * 1000; }
  return out;
}
// Mais da metade de quem está assistindo.
export const need = (people) => Math.floor(Math.max(1, people) / 2) + 1;
