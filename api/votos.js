// Assistir junto: guarda o que está no ar em cada call e conta os votos para passar ou voltar.
import { getCache } from '@vercel/functions';
import { need, onAir } from '../tv/grade.js';
import { json, place, signedUser, token, VALID } from './_discord.js';
import { DEMO, program } from './tv.js';

const HOURS = 6 * 3600, SEEN = 45_000, BEAT = 20_000, WARN = 2000; // aviso antes de trocar, para todos trocarem no mesmo instante
const store = () => getCache({ namespace: 'vortcy-tv' });
// Um pedido por vez em cada call, para um voto não apagar o outro.
const lines = new Map();
function turn(id, work) {
  const mine = (lines.get(id) ?? Promise.resolve()).then(work, work), end = mine.catch(() => {}).then(() => { if (lines.get(id) === end) lines.delete(id); });
  lines.set(id, end);
  return mine;
}

// A memória do Vercel às vezes devolve, por menos de um segundo, o valor anterior. Por isso cada gravação tem número,
// vale sempre o maior, e o que este processo já viu nunca volta atrás.
const known = new Map(), crowds = new Map();
const tidy = (map) => { if (map.size > 500) map.delete(map.keys().next().value); };
export const newest = (list) => list.filter(Boolean).reduce((a, b) => (!a || b.v > a.v || (b.v === a.v && b.desde > a.desde) ? b : a), null);
async function recall(room, times = 1) {
  const best = newest([known.get(room), ...await Promise.all(Array.from({ length: times }, () => store().get(`no-ar:${room}`)))]);
  if (best) { known.delete(room); known.set(room, best); tidy(known); }
  return best;
}
async function save(room, state, old) {
  const next = { ...state, v: (old?.v ?? 0) + 1 };
  known.set(room, next);
  await store().set(`no-ar:${room}`, next, { ttl: HOURS });
  return next;
}
// Quem está assistindo: pessoa -> hora em que deu sinal. Negativo: saiu.
export function merge(...all) { const out = {}; for (const x of all) for (const [k, t] of Object.entries(x ?? {})) if (!(Math.abs(out[k] ?? 0) >= Math.abs(t))) out[k] = t; return out; }
async function crowd(room, who, leaving, now) {
  const all = merge(crowds.get(room), await store().get(`gente:${room}`)), had = all[who];
  for (const [k, t] of Object.entries(all)) if (now - Math.abs(t) > SEEN) delete all[k];
  const write = leaving ? had > 0 : !(had > 0) || now - had > BEAT;
  if (write) all[who] = leaving ? -now : now;
  crowds.set(room, all);
  tidy(crowds);
  if (write) await store().set(`gente:${room}`, all, { ttl: 300 });
  return Object.fromEntries(Object.entries(all).filter(([, t]) => t > 0));
}

// O que está no ar. list: [{ id, tempo }] de agora.
export function follow(old, list, now) {
  if (!list.length) return null;
  const small = list.map(({ id, tempo }) => ({ id, tempo }));
  if (!old?.lista?.length) return { lista: small, id: small[0].id, desde: now, votos: {} };
  const live = onAir(old.lista, now, old), cut = old.lista[live.index], same = JSON.stringify(old.lista) === JSON.stringify(small);
  // Apagaram o corte que estava passando: vai para o começo da lista nova.
  if (!small.some((c) => c.id === cut.id)) return { lista: small, id: small[0].id, desde: now, votos: {} };
  if (live.inicio === old.desde) return old;
  // Trocou de corte: a votação recomeça, e corte novo entra na fila só aqui, sem cortar ninguém no meio.
  return { lista: same ? old.lista : small, id: cut.id, desde: live.inicio, votos: {} };
}
export function vote(state, who, choice, people, now) {
  const votos = { ...state.votos };
  if (choice) votos[who] = choice; else delete votos[who];
  const next = { ...state, votos }, n = count(next, people);
  const way = n.mais >= need(people.length) ? 1 : n.menos >= need(people.length) ? -1 : 0;
  if (!way) return next;
  const at = state.lista.findIndex((c) => c.id === state.id), size = state.lista.length;
  return { lista: state.lista, id: state.lista[(at + way + size) % size].id, desde: now + WARN, votos: {} };
}
// Só vale o voto de quem ainda está assistindo.
export const count = (state, people) => { const v = people.map((p) => state.votos[p]); return { mais: v.filter((x) => x === 1).length, menos: v.filter((x) => x === -1).length }; };

async function handle(request, { instance, eu, acao, rodada, voto, demo }) {
  let room = 'demo', cuts = DEMO, who = /^[\w-]{8,40}$/.test(eu ?? '') ? `a-${eu}` : null;
  if (!demo) {
    if (!token()) return json({ erro: 'desligada' }, 503);
    if (!VALID.test(instance ?? '')) return json({ erro: 'fora' }, 400);
    const at = await place(instance), signed = await signedUser(request);
    if (!at) return json({ erro: 'fora' }, 403);
    room = instance;
    if (signed && signed.guild && signed.guild !== at.guild) return json({ erro: 'fora' }, 403);
    // Com a assinatura do Discord ligada, cada conta vale um voto, e pedido sem ela não vota.
    if (signed) { who = `u-${signed.user}`; if (!await store().get('assinado')) await store().set('assinado', 1, { ttl: 24 * 3600 }); } else if (acao && await store().get('assinado')) return json({ erro: 'fora' }, 401);
    cuts = (await program(at.guild)).cortes;
  }
  if (!who) return json({ erro: 'fora' }, 400);
  return turn(room, async () => {
    const now = Date.now(), seen = await crowd(room, who, acao === 'sair', now);
    if (acao === 'sair') return json({ ok: true });
    const people = Object.keys(seen);
    let state = await recall(room);
    // Vai gravar? Confere antes com a leitura reforçada, para não partir de um estado velho.
    if (acao || follow(state, cuts, now) !== state) state = await recall(room, 4);
    const old = state;
    state = follow(state, cuts, now);
    if (!state) return json({ agora: now, vazia: true });
    // Voto para um corte que já saiu não conta no seguinte.
    if (acao === 'votar' && rodada === state.desde && [1, -1, 0].includes(voto) && (state.votos[who] ?? 0) !== voto) state = vote(state, who, voto, people, now);
    if (state !== old) state = await save(room, state, old);
    return json({ agora: now, id: state.id, desde: state.desde, ordem: state.lista.map((x) => x.id), pessoas: people.length, precisa: need(people.length), votos: count(state, people), meu: state.votos[who] ?? 0 });
  });
}
const safe = async (request, x) => { try { return await handle(request, x); } catch (e) { console.error('Votos:', e.message); return json({ erro: e.status === 404 ? 'fora' : 'discord' }, e.status === 404 ? 403 : 502); } };
export const GET = (request) => { const q = new URL(request.url).searchParams; return safe(request, { instance: q.get('instance'), eu: q.get('eu'), demo: q.has('demo') }); };
export async function POST(request) {
  const b = await request.json().catch(() => null);
  if (!b || !['votar', 'sair'].includes(b.acao)) return json({ erro: 'fora' }, 400);
  return safe(request, { instance: b.instance, eu: b.eu, acao: b.acao, rodada: b.rodada, voto: b.voto, demo: b.demo === true });
}
