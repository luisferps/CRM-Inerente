import { useState, useMemo } from 'react';
import { ETAPAS_FUNIL_COMPLETO, ETAPAS_LABEL, normModalidade } from '../constants';

function getEtapaLabel(c) {
  for (let i = ETAPAS_FUNIL_COMPLETO.length - 1; i >= 0; i--) {
    if (c[ETAPAS_FUNIL_COMPLETO[i]]) return ETAPAS_LABEL[ETAPAS_FUNIL_COMPLETO[i]];
  }
  return '—';
}

const modColors = {
  Compra: { bg: '#dcfce7', color: '#065f46' },
  Venda: { bg: '#dbeafe', color: '#1d4ed8' },
  Locação: { bg: '#ede9fe', color: '#7e22ce' },
};

function GraficoLinha({ dados }) {
  if (!dados || dados.length === 0) return (
    <div style={{ textAlign: 'center', color: '#9ca3af', padding: 20, fontSize: 13 }}>Sem dados suficientes para o gráfico.</div>
  );

  const maxVal = Math.max(...dados.map(d => d.total), 1);
  const W = 500, H = 160, padL = 30, padB = 30, padT = 10, padR = 10;
  const w = W - padL - padR;
  const h = H - padB - padT;

  function x(i) { return padL + (i / (dados.length - 1 || 1)) * w; }
  function y(v) { return padT + h - (v / maxVal) * h; }

  const pontos = dados.map((d, i) => `${x(i)},${y(d.total)}`).join(' ');
  const area = `${padL},${padT + h} ${pontos} ${x(dados.length-1)},${padT + h}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: W, height: 'auto' }}>
      {/* Grid */}
      {[0, 0.25, 0.5, 0.75, 1].map(p => (
        <line key={p} x1={padL} y1={padT + h * (1-p)} x2={W - padR} y2={padT + h * (1-p)}
          stroke="#f3f4f6" strokeWidth="1" />
      ))}
      {/* Área */}
      <polygon points={area} fill="#2563eb" opacity="0.08" />
      {/* Linha */}
      <polyline points={pontos} fill="none" stroke="#2563eb" strokeWidth="2" strokeLinejoin="round" />
      {/* Pontos */}
      {dados.map((d, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(d.total)} r="4" fill="#2563eb" stroke="#fff" strokeWidth="2" />
          {d.total > 0 && (
            <text x={x(i)} y={y(d.total) - 8} textAnchor="middle" fontSize="10" fill="#2563eb" fontWeight="700">{d.total}</text>
          )}
        </g>
      ))}
      {/* Labels X */}
      {dados.map((d, i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="9" fill="#9ca3af">{d.mes}</text>
      ))}
    </svg>
  );
}

export default function InativosTab({ data, onOpenModal, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [search, setSearch] = useState('');
  const [filterModalidade, setFilterModalidade] = useState('');
  const [filterCorretor, setFilterCorretor] = useState('');
  const [filterSaida, setFilterSaida] = useState(''); // (Item 4) '' todos · adiado · perdido

  const corretoresUnicos = useMemo(() => [...new Set(data.map(c => c.corretor).filter(Boolean))].sort(), [data]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return data.filter(c =>
      (!q || c.nome.toLowerCase().includes(q) || (c.telefone || '').includes(q) || (c.motivo_desistencia || '').toLowerCase().includes(q)) &&
      (!filterModalidade || normModalidade(c.modalidade) === normModalidade(filterModalidade)) &&
      (!filterCorretor || c.corretor === filterCorretor) &&
      (!filterSaida || (filterSaida === 'adiado' ? c.saida === 'adiado' : c.saida !== 'adiado'))
    );
  }, [data, search, filterModalidade, filterCorretor, filterSaida]);
  const nAdiados = useMemo(() => data.filter(c => c.saida === 'adiado').length, [data]);
  const brData = d => { const [a, m, dd] = String(d || '').slice(0, 10).split('-'); return dd ? `${dd}/${m}/${a}` : ''; };

  // Dados para gráfico de linha - negócios fechados por mês (contrato = true)
  const dadosGrafico = useMemo(() => {
    const todos = [...data]; // inclui finalizados e ativos com contrato
    const porMes = {};
    todos.filter(c => c.contrato).forEach(c => {
      const d = new Date(c.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (!porMes[key]) porMes[key] = { mes: label, total: 0 };
      porMes[key].total += 1;
    });
    return Object.entries(porMes).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([,v]) => v);
  }, [data]);

  async function handleDelete(id) {
    await onDelete(id);
    setConfirmDelete(null);
  }

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Tratativas Finalizadas</h2>
        <p style={{ fontSize: 13, color: '#6b7280' }}>Tratativas fora do funil: perdidas (com o motivo) e adiadas (voltam sozinhas na data).</p>
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          {[['', 'Todas'], ['adiado', `Adiadas (${nAdiados})`], ['perdido', 'Perdidas']].map(([v, t]) => (
            <button key={v || 'todas'} type="button" onClick={() => setFilterSaida(v)}
              style={{ padding: '4px 12px', borderRadius: 999, fontSize: 12, cursor: 'pointer', border: '1px solid ' + (filterSaida === v ? '#111827' : '#d1d5db'), background: filterSaida === v ? '#111827' : '#fff', color: filterSaida === v ? '#fff' : '#374151' }}>{t}</button>
          ))}
        </div>
      </div>

      {/* Gráfico de linha */}
      {dadosGrafico.length > 0 && (
        <div className="dash-section" style={{ marginBottom: 20 }}>
          <div className="dash-section-title">📈 Negócios Fechados por Mês</div>
          <GraficoLinha dados={dadosGrafico} />
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <input placeholder="🔍 Buscar por nome, telefone ou motivo..."
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13, fontFamily: 'Inter, sans-serif', outline: 'none' }} />
        <select value={filterModalidade} onChange={e => setFilterModalidade(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13 }}>
          <option value="">Todas modalidades</option>
          <option>Compra</option><option>Venda</option><option>Locação</option>
        </select>
        <select value={filterCorretor} onChange={e => setFilterCorretor(e.target.value)}
          style={{ padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13 }}>
          <option value="">Todos corretores</option>
          {corretoresUnicos.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
              {['Nome','Telefone','Modalidade','Localização','Saída','Última Etapa','Corretor',''].map(h => (
                <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#9ca3af' }}>Nenhuma tratativa finalizada.</td></tr>
            )}
            {filtered.map(c => {
              const mc = modColors[c.modalidade] || { bg: '#f3f4f6', color: '#4b5563' };
              return (
                <tr key={c.id} style={{ borderBottom: '1px solid #f3f4f6', opacity: 0.85 }}>
                  <td style={{ padding: '12px 16px', fontWeight: 600 }}>{c.nome}</td>
                  <td style={{ padding: '12px 16px', color: '#6b7280' }}>{c.telefone || '—'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    {c.modalidade ? <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: mc.bg, color: mc.color }}>{c.modalidade}</span> : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#6b7280' }}>{c.localizacao || '—'}</td>
                  <td style={{ padding: '12px 16px', fontSize: 12 }}>
                    {c.saida === 'adiado'
                      ? <span style={{ padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: '#dbeafe', color: '#1e40af' }}>Adiado até {brData(c.adiado_ate)}</span>
                      : <span style={{ color: '#dc2626' }}>{c.motivo_desistencia || '—'}</span>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#6b7280', fontSize: 12 }}>{getEtapaLabel(c)}</td>
                  <td style={{ padding: '12px 16px', color: '#6b7280' }}>{c.corretor || '—'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => onOpenModal(c)} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', color: '#6b7280', fontSize: 12, cursor: 'pointer' }}>Editar</button>
                      <button onClick={() => setConfirmDelete(c.id)} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fee2e2', color: '#dc2626', fontSize: 12, cursor: 'pointer' }}>✕</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 28, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>Confirmar exclusão</div>
            <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>Esta ação não pode ser desfeita.</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDelete(null)} style={{ padding: '8px 20px', borderRadius: 6, border: '1px solid #d1d5db', background: '#fff', color: '#6b7280', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={() => handleDelete(confirmDelete)} style={{ padding: '8px 20px', borderRadius: 6, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Excluir</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
