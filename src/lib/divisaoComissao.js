// Divisão da comissão no fechamento (Luis 30/12 14h59: "tem que somar 100%; não existe comissão maior ou menor que 100%").
// Cada participante tem um percentual de verdade (nada em branco virando zero), entre 0 e 100, e a soma é 100.
export function conferirDivisao(divisao) {
  const lista = Array.isArray(divisao) ? divisao : [];
  if (!lista.length) return { ok: true, itens: [] };
  const itens = []; let soma = 0;
  for (const d of lista) {
    const nome = (d && d.nome) || 'um corretor';
    const t = String(d && d.pct != null ? d.pct : '').trim().replace('%', '').replace(',', '.');
    if (t === '') return { ok: false, erro: 'Falta o percentual de ' + nome + ' na divisão da comissão.' };
    const v = Number(t);
    if (!isFinite(v) || v <= 0 || v > 100) return { ok: false, erro: 'O percentual de ' + nome + ' (' + t + '%) não vale: cada um tem que ficar entre 0 e 100%.' };
    soma += v; itens.push({ ...d, pct: v });
  }
  if (Math.abs(soma - 100) > 0.01) return { ok: false, erro: 'A divisão da comissão soma ' + String(Math.round(soma * 100) / 100).replace('.', ',') + '%: tem que dar 100%.' };
  return { ok: true, itens };
}
