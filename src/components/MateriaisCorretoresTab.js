import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';

// (Luis 13/12/2026, item 30 do Mercado) materiais que corretores de outras imobiliárias mandaram quando o Mercado pediu (caminho contrário).
// Aba separada: não mistura com clientes. Busca pelo imóvel ("3 suítes no Bueno"), porque depois a gente lembra do imóvel, não do corretor.
const BACKEND = 'https://agentes-de-whatsapp-production.up.railway.app';

function fmtData(v) {
  if (!v) return '—';
  try { return new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return '—'; }
}
function fmtTel(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) return '(' + d.slice(2, 4) + ') ' + d.slice(4, 9) + '-' + d.slice(9);
  if (d.length === 12 && d.startsWith('55')) return '(' + d.slice(2, 4) + ') ' + d.slice(4, 8) + '-' + d.slice(8);
  return t || '';
}

export default function MateriaisCorretoresTab() {
  const [itens, setItens] = useState([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState(null);

  const carregar = useCallback(async (b) => {
    setCarregando(true); setErro('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data && data.session ? data.session.access_token : '';
      const r = await fetch(BACKEND + '/mercado-corretores/recebidos?busca=' + encodeURIComponent(b || ''), { headers: { Authorization: 'Bearer ' + token } });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'erro ao carregar');
      setItens(j.itens || []);
    } catch (e) { setErro(e.message); }
    setCarregando(false);
  }, []);

  useEffect(() => { carregar(''); }, [carregar]);

  return (
    <div style={{ padding: '4px 2px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>🤝 Materiais de corretores</h2>
        <form onSubmit={e => { e.preventDefault(); carregar(busca); }} style={{ display: 'flex', gap: 6 }}>
          <input value={busca} onChange={e => setBusca(e.target.value)} placeholder='Ex.: 3 suítes Bueno, lote Goiânia 2' style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', fontSize: 13, minWidth: 240 }} />
          <button type='submit' style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer', fontSize: 13 }}>Buscar</button>
        </form>
        <span style={{ fontSize: 12, color: '#6b7280' }}>Material que outros corretores mandaram quando a gente pediu pra um cliente nosso.</span>
      </div>
      {erro && <div style={{ color: '#dc2626', marginBottom: 10 }}>⚠️ {erro}</div>}
      {carregando ? <div style={{ color: '#9ca3af' }}>Carregando...</div> : !itens.length ? <div style={{ color: '#9ca3af' }}>Nenhum material ainda.</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {itens.map(x => (
            <div key={x.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 12px', background: '#fff' }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'baseline', cursor: 'pointer' }} onClick={() => setAberto(aberto === x.id ? null : x.id)}>
                <strong style={{ fontSize: 14 }}>{[x.tipo, x.setor].filter(Boolean).join(' · ') || 'Imóvel'}</strong>
                {x.metragem && <span style={{ fontSize: 13 }}>{x.metragem}</span>}
                {x.valor && <span style={{ fontSize: 13, color: '#059669' }}>{x.valor}</span>}
                <span style={{ fontSize: 12, color: '#6b7280' }}>{x.nome || 'Corretor'} · <a href={'https://wa.me/' + String(x.tel || '').replace(/\D/g, '')} target='_blank' rel='noreferrer' style={{ color: '#25D366' }}>{fmtTel(x.tel)}</a></span>
                <span style={{ fontSize: 12, color: '#6b7280' }}>📎 {x.n_midias || 0} mídia(s)</span>
                <span style={{ fontSize: 12, color: '#6b7280', marginLeft: 'auto' }}>{fmtData(x.em)} · {x.status}</span>
              </div>
              {aberto === x.id && <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, margin: '8px 0 0', color: '#374151' }}>{x.texto || '(só mídia)'}</pre>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
