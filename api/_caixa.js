// Caixa do site: o que o bot e o vortcy.tech combinam para o Pix pago no site liberar o servidor certo.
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
// Referência do pagamento no Mercado Pago: servidor, meses, centavos, sorteio e assinatura. Cabe nos 64 caracteres que ele aceita.
const sign = (secret, body) => createHmac('sha256', `pedido:${secret}`).update(body).digest('hex').slice(0, 16);
export function ticket(secret, { servidor, meses, cents }) {
  const body = `w-${servidor}-${meses}-${cents}-${randomBytes(4).toString('hex')}`;
  return `${body}-${sign(secret, body)}`;
}
export function readTicket(secret, text) {
  const m = /^(w-(\d{15,22})-(\d{1,2})-(\d{3,6})-[0-9a-f]{8})-([0-9a-f]{16})$/.exec(String(text ?? ''));
  if (!m || !timingSafeEqual(Buffer.from(m[5]), Buffer.from(sign(secret, m[1])))) return null;
  return { servidor: m[2], meses: Number(m[3]), cents: Number(m[4]) };
}
