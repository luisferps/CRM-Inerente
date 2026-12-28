// (Luis 28/12 10h05) Regra única do telefone no CRM: no Brasil o número é 55 + DDD + 9 + 8 dígitos, e o WhatsApp
// às vezes guarda só DDD + 8 (sem o 9). Os dois são o mesmo número: comparar sempre pelos 8 finais; link do WhatsApp sempre por aqui.
const dig = v => String(v || '').replace(/\D/g, '');
// número de fora do Brasil já vem com o código do país (12+ dígitos que não começam com 55)
const estrangeiro = d => d.length >= 12 && !d.startsWith('55');
// DDD + número (tira o 55 de quem colou do WhatsApp)
export function telBR(v) { let d = dig(v); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2); return d; }
export function mesmoTelefone(a, b) { const x = dig(a).slice(-8), y = dig(b).slice(-8); return x.length === 8 && x === y; }
export function linkWhats(v, internacional) {
  const d = dig(v); if (!d) return null;
  if (internacional || estrangeiro(d)) return 'https://wa.me/' + d;
  return 'https://wa.me/55' + telBR(d);
}
// (xx) xxxxx-xxxx ou (xx) xxxx-xxxx; número de fora fica como veio
export function fmtTel(t) {
  const d = telBR(t);
  if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return t || '';
}
