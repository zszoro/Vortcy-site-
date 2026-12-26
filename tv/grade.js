// Grade da TV. Todo mundo calcula o mesmo ponto pelo relógio, então ninguém precisa avisar ninguém.
export const PAUSE = 0.6; // respiro entre um corte e outro, em segundos
const long = (c) => c.tempo + PAUSE;
export const total = (list) => list.reduce((n, c) => n + long(c), 0);
// O que está no ar em um instante (ms): qual corte e em que segundo.
export function onAir(list, now) {
  if (!list.length) return null;
  let at = (now / 1000) % total(list);
  for (let index = 0; index < list.length; index++) { if (at < long(list[index])) return { index, at: Math.min(at, list[index].tempo), left: long(list[index]) - at }; at -= long(list[index]); }
  return { index: 0, at: 0, left: long(list[0]) };
}
// Próximos cortes, com a hora em que cada um entra.
export function guide(list, now, count = 6) {
  const live = onAir(list, now), out = [];
  if (!live) return out;
  let when = now + live.left * 1000;
  for (let k = 1; k <= Math.min(count, list.length - 1); k++) { const index = (live.index + k) % list.length; out.push({ index, when }); when += long(list[index]) * 1000; }
  return out;
}
