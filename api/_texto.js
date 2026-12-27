// Comentário do feed: curto, sem link, sem marcar ninguém e sem ofensa pesada. O bot usa a mesma regra no botão do Discord.
const flat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[^a-z\s]/g, '').replace(/(.)\1{2,}/g, '$1').replace(/\s+/g, ' ');
const BAD = /\b(macac[oa]s?|crioul[oa]s?|viad(o|os|inho)|bich(a|as|ona)|sapat(ao|ona)|traveco|nazi\w*|hitler|retardad[oa]s?|mongol(oide)?|se mata|vai se matar|merece morrer|vou te (matar|estuprar|pegar)|estupr\w+|pedofil\w+|cp)\b/;
export const MAX = 140;
export function clean(raw) {
  const s = String(raw ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 1) return { erro: 'Escreva alguma coisa.' };
  if (s.length > MAX) return { erro: `Até ${MAX} letras.` };
  if (/https?:|www\.|discord\.gg|\b[\w-]+\.(com|net|gg|br|xyz|io|me|link|site|shop)\b|<@|@everyone|@here|\d[\d\s().-]{8,}\d/i.test(s)) return { erro: 'Comentário não pode ter link, marcação nem telefone.' };
  if (BAD.test(flat(s))) return { erro: 'Esse comentário não passa. Escreva de outro jeito.' };
  return { texto: s };
}
export const guard = (s) => String(s).replace(/[\\*_~`|>#[\]()]/g, '\\$&'); // sem formatação dentro do Discord
export const open = (s) => String(s).replace(/\\([\\*_~`|>#[\]()])/g, '$1');
export const write = (name, home, text) => `**${guard(name)}** · ${guard(home)}\n> ${guard(text)}`;
export function read(content) { const m = /^\*\*(.+?)\*\* · (.+)\n> ([^\n]+)$/.exec(content ?? ''); return m ? { nome: open(m[1]), casa: open(m[2]), texto: open(m[3]) } : null; }
