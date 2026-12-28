// Caixa do site: o que o bot e o vortcy.tech combinam para o Pix pago no site virar uma key.
// O mesmo arquivo existe no bot, em src/caixa.js. Mude os dois juntos.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Os dois lados têm o token do bot. As chaves saem dele, então não há nada para configurar.
const key = (secret) => createHash('sha256').update(`caixa:${secret}`).digest();
export function wrap(secret, data) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(secret), iv), out = Buffer.concat([c.update(JSON.stringify(data)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), out]).toString('base64');
}
export function unwrap(secret, text) {
  try {
    const raw = Buffer.from(String(text), 'base64'), d = createDecipheriv('aes-256-gcm', key(secret), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
  } catch { return null; }
}
// Referência do pagamento no Mercado Pago: tipo (k, ou c para a key que deixa o bot com a cara do cliente), meses, centavos, sorteio e assinatura. Cabe nos 64 caracteres que ele aceita.
const sign = (secret, body) => createHmac('sha256', `pedido:${secret}`).update(body).digest('hex').slice(0, 16);
export function ticket(secret, { meses, cents, cara = false }) {
  const body = `${cara ? 'c' : 'k'}-${meses}-${cents}-${randomBytes(8).toString('hex')}`;
  return `${body}-${sign(secret, body)}`;
}
export function readTicket(secret, text) {
  const m = /^([kc]-(\d{1,2})-(\d{3,6})-[0-9a-f]{16})-([0-9a-f]{16})$/.exec(String(text ?? ''));
  if (!m || !timingSafeEqual(Buffer.from(m[4]), Buffer.from(sign(secret, m[1])))) return null;
  return { meses: Number(m[2]), cents: Number(m[3]), ...(m[1][0] === 'c' && { cara: true }) };
}
// A key sai do pagamento: o site e o bot chegam na mesma sem precisar combinar. Sem as letras que confundem (I, L, O e U).
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', shape = (k) => `VORTCY-${k.match(/.{4}/g).join('-')}`;
export const keyOf = (secret, reference) => shape([...createHmac('sha256', `key:${secret}`).update(String(reference)).digest().subarray(0, 16)].map((n) => ABC[n % 32]).join(''));
// Aceita minúscula, espaço, sem traço e a troca comum de O por 0 e de I ou L por 1.
export function readKey(text) {
  const k = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^VORTCY/, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return k.length === 16 && [...k].every((c) => ABC.includes(c)) ? shape(k) : null;
}
