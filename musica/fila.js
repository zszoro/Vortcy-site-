// Contas da fila, separadas da página para dar para testar.
export const EASE = 2.5; // segundos de diferença que ninguém percebe
// O que toca agora e em que segundo. antes: falta quanto para a próxima começar.
export function onNow(faixas, now) {
  const at = faixas.findIndex((f) => now < f.ini + f.dur * 1000);
  if (at < 0) return { faixa: null, depois: [] };
  const faixa = faixas[at], s = (now - faixa.ini) / 1000;
  return { faixa, segundo: Math.max(0, s), antes: Math.max(0, -s), depois: faixas.slice(at + 1) };
}
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Relógio do servidor: das medidas, vale a que voltou mais rápido.
export const offset = (list) => list.sort((a, b) => a.demora - b.demora)[0]?.erro ?? 0;
