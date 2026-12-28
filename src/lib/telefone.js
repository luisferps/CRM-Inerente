// (Luis 28/12 10h05) Regra única do telefone no CRM (o telCanonico que era de lib/clientes.js mora aqui agora): no Brasil o número é 55 + DDD + 9 + 8 dígitos, e o WhatsApp
// às vezes guarda só DDD + 8 (sem o 9). Os dois são o mesmo número: comparar sempre pelos 8 finais; link do WhatsApp sempre por aqui.
const dig = v => String(v || '').replace(/\D/g, '');
// número de fora do Brasil já vem com o código do país (12+ dígitos que não começam com 55)
const estrangeiro = d => d.length >= 12 && !d.startsWith('55');
// Telefone canonico = DDD + número: só dígitos; 12–13 dígitos começando com 55 perdem o 55 (mesmo critério da função SQL public.tel_canonico,
// que mantém clientes.telefone_norm — não mudar um sem o outro)
export function telCanonico(v) { const d = dig(v); if (d.length >= 12 && d.length <= 13 && d.startsWith('55')) return d.slice(2); return d; }
export function mesmoTelefone(a, b) { const x = dig(a).slice(-8), y = dig(b).slice(-8); return x.length === 8 && x === y; }
export function linkWhats(v, internacional) {
  const d = dig(v); if (!d) return null;
  if (internacional || estrangeiro(d)) return 'https://wa.me/' + d;
  return 'https://wa.me/55' + telCanonico(d);
}
// (xx) xxxxx-xxxx ou (xx) xxxx-xxxx; número de fora fica como veio
export function fmtTel(t) {
  const d = telCanonico(t);
  if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return t || '';
}
