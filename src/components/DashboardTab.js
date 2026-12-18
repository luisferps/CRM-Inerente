import { useMemo, useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { ETAPAS_FUNIL, ETAPAS_LABEL, normModalidade } from '../constants';

const PERIODOS = [
  { label: 'Este mês', value: 'mes' },
  { label: 'Último trimestre', value: 'trimestre' },
  { label: 'Este ano', value: 'ano' },
  { label: 'Tudo', value: 'tudo' },
];

function filtrarPorPeriodo(data, periodo) {
  if (periodo === 'tudo') return data;
  const hoje = new Date();
  const inicio = new Date();
  if (periodo === 'mes') { inicio.setDate(1); inicio.setHours(0,0,0,0); }
  else if (periodo === 'trimestre') { inicio.setMonth(hoje.getMonth()-2); inicio.setDate(1); inicio.setHours(0,0,0,0); }
  else if (periodo === 'ano') { inicio.setMonth(0); inicio.setDate(1); inicio.setHours(0,0,0,0); }
  return data.filter(c => new Date(c.created_at) >= inicio && new Date(c.created_at) <= hoje);
}

function PizzaChart({ dados, titulo }) {
  const total = dados.reduce((s, d) => s + d.valor, 0);
  if (total === 0) return <div style={{ textAlign: 'center', color: '#9ca3af', padding: 20, fontSize: 13 }}>Sem dados</div>;
  const cores = ['#2563eb','#059669','#7c3aed','#d97706','#dc2626','#0891b2','#65a30d','#db2777','#ea580c','#0284c7'];
  let angulo = 0;
  const fatias = dados.map((d, i) => {
    const pct = d.valor / total;
    const rad = pct * 2 * Math.PI;
    const x1 = 50 + 40 * Math.cos(angulo);
    const y1 = 50 + 40 * Math.sin(angulo);
    angulo += rad;
    const x2 = 50 + 40 * Math.cos(angulo);
    const y2 = 50 + 40 * Math.sin(angulo);
    const large = pct > 0.5 ? 1 : 0;
    return { ...d, x1, y1, x2, y2, large, cor: cores[i % cores.length], pct };
  });
  return (
    <div>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: '#374151' }}>{titulo}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
        <svg viewBox="0 0 100 100" style={{ width: 120, height: 120, flexShrink: 0 }}>
          {fatias.map((f, i) => (
            <path key={i} d={`M 50 50 L ${f.x1} ${f.y1} A 40 40 0 ${f.large} 1 ${f.x2} ${f.y2} Z`} fill={f.cor} stroke="#fff" strokeWidth="1" />
          ))}
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {fatias.map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: f.cor, flexShrink: 0 }} />
              <span style={{ color: '#374151' }}>{f.label}</span>
              <span style={{ fontWeight: 700, color: '#1a1a2e' }}>{f.valor}</span>
              <span style={{ color: '#9ca3af' }}>({Math.round(f.pct * 100)}%)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GraficoEvolucao({ data }) {
  // Agrupa todas as tratativas por mês, independente do filtro de período
  const dadosMeses = useMemo(() => {
    const porMes = {};
    data.forEach(c => {
      if (!c.created_at) return;
      const d = new Date(c.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (!porMes[key]) porMes[key] = { mes: label, total: 0, compras: 0, locacoes: 0 };
      porMes[key].total += 1;
      if (normModalidade(c.modalidade) === 'Comprador') porMes[key].compras += 1;
      if (normModalidade(c.modalidade) === 'Locatário') porMes[key].locacoes += 1;
    });
    return Object.entries(porMes).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([,v]) => v);
  }, [data]);

  if (dadosMeses.length < 2) return null;

  const maxVal = Math.max(...dadosMeses.map(d => d.total), 1);
  const W = 520, H = 160, padL = 28, padB = 28, padT = 10, padR = 10;
  const w = W - padL - padR;
  const h = H - padB - padT;
  const x = i => padL + (i / (dadosMeses.length - 1)) * w;
  const y = v => padT + h - (v / maxVal) * h;
  const pontos = dadosMeses.map((d, i) => `${x(i)},${y(d.total)}`).join(' ');
  const area = `${padL},${padT+h} ${pontos} ${x(dadosMeses.length-1)},${padT+h}`;

  return (
    <div className="dash-section" style={{ marginBottom: 16 }}>
      <div className="dash-section-title">📈 Tratativas Novas por Mês</div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: W, height: 'auto' }}>
        {[0,0.25,0.5,0.75,1].map(p => (
          <line key={p} x1={padL} y1={padT+h*(1-p)} x2={W-padR} y2={padT+h*(1-p)} stroke="#f3f4f6" strokeWidth="1" />
        ))}
        <polygon points={area} fill="#2563eb" opacity="0.08" />
        <polyline points={pontos} fill="none" stroke="#2563eb" strokeWidth="2" strokeLinejoin="round" />
        {dadosMeses.map((d, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(d.total)} r="4" fill="#2563eb" stroke="#fff" strokeWidth="2" />
            {d.total > 0 && <text x={x(i)} y={y(d.total)-8} textAnchor="middle" fontSize="10" fill="#2563eb" fontWeight="700">{d.total}</text>}
            <text x={x(i)} y={H-8} textAnchor="middle" fontSize="9" fill="#9ca3af">{d.mes}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// Análise por origem: conversão (recebidos / total) e evolução mensal.
// "Recebido" = negócio efetivamente ganho (c.recebido && c.ativo === 'S'),
// mesmo critério da aba Recebidos.
function OrigemAnalise({ data }) {
  const cores = ['#2563eb','#059669','#7c3aed','#d97706','#dc2626','#0891b2','#65a30d','#db2777'];

  // Conversão por origem: total de tratativas, quantas viraram recebido, taxa %.
  const conversao = useMemo(() => {
    const m = {};
    data.forEach(c => {
      const origem = c.origem || 'Sem origem';
      if (!m[origem]) m[origem] = { origem, total: 0, recebidos: 0 };
      m[origem].total += 1;
      if (c.recebido && c.ativo === 'S') m[origem].recebidos += 1;
    });
    return Object.values(m)
      .map(o => ({ ...o, taxa: o.total > 0 ? o.recebidos / o.total : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [data]);

  // Top origens (por volume) para a evolução mensal.
  const topOrigens = useMemo(
    () => conversao.slice(0, 5).map(o => o.origem).filter(o => o !== 'Sem origem'),
    [conversao]
  );

  // Evolução mensal por origem (últimos 12 meses), só das top origens.
  const evolucao = useMemo(() => {
    const porMes = {};
    data.forEach(c => {
      if (!c.created_at || !c.origem || !topOrigens.includes(c.origem)) return;
      const d = new Date(c.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (!porMes[key]) { porMes[key] = { mes: label }; topOrigens.forEach(o => porMes[key][o] = 0); }
      porMes[key][c.origem] += 1;
    });
    return Object.entries(porMes).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([,v]) => v);
  }, [data, topOrigens]);

  if (conversao.length === 0) return null;

  const maxConv = Math.max(...conversao.map(o => o.total), 1);

  // Geometria do gráfico de linhas (evolução por origem)
  const W = 520, H = 180, padL = 28, padB = 28, padT = 10, padR = 10;
  const w = W - padL - padR, h = H - padB - padT;
  const maxEvo = Math.max(1, ...evolucao.flatMap(m => topOrigens.map(o => m[o] || 0)));
  const x = i => padL + (evolucao.length > 1 ? (i / (evolucao.length - 1)) * w : 0);
  const y = v => padT + h - (v / maxEvo) * h;

  return (
    <div className="dash-section" style={{ marginBottom: 16 }}>
      <div className="dash-section-title">🎯 Origens — Conversão e Evolução</div>

      {/* Conversão por origem: barras com total, recebidos e taxa */}
      <div style={{ marginBottom: 20 }}>
        {conversao.map((o, i) => (
          <div key={o.origem} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <div style={{ width: 110, fontSize: 13, fontWeight: 600, color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.origem}</div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: '#6b7280' }}>{o.total} tratativa{o.total !== 1 ? 's' : ''} · {o.recebidos} fechada{o.recebidos !== 1 ? 's' : ''}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: o.taxa >= 0.15 ? '#059669' : o.taxa > 0 ? '#d97706' : '#9ca3af' }}>{Math.round(o.taxa * 100)}%</span>
              </div>
              <div style={{ background: '#e5e7eb', borderRadius: 99, height: 8, overflow: 'hidden', position: 'relative' }}>
                <div style={{ width: `${Math.round((o.total / maxConv) * 100)}%`, height: '100%', background: '#e5e7eb', borderRadius: 99 }} />
                <div style={{ position: 'absolute', top: 0, left: 0, width: `${Math.round((o.recebidos / maxConv) * 100)}%`, height: '100%', background: cores[i % cores.length], borderRadius: 99, transition: 'width 0.4s' }} />
              </div>
            </div>
          </div>
        ))}
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 8 }}>
          Barra cheia = total de tratativas · parte colorida = negócios fechados (recebidos)
        </div>
      </div>

      {/* Evolução mensal por origem (top origens) */}
      {evolucao.length >= 2 && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, color: '#374151' }}>Tratativas por origem ao longo dos meses</div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: W, height: 'auto' }}>
            {[0,0.25,0.5,0.75,1].map(p => (
              <line key={p} x1={padL} y1={padT+h*(1-p)} x2={W-padR} y2={padT+h*(1-p)} stroke="#f3f4f6" strokeWidth="1" />
            ))}
            {topOrigens.map((origem, oi) => {
              const pts = evolucao.map((m, i) => `${x(i)},${y(m[origem] || 0)}`).join(' ');
              return <polyline key={origem} points={pts} fill="none" stroke={cores[oi % cores.length]} strokeWidth="2" strokeLinejoin="round" />;
            })}
            {evolucao.map((m, i) => (
              <text key={i} x={x(i)} y={H-8} textAnchor="middle" fontSize="9" fill="#9ca3af">{m.mes}</text>
            ))}
          </svg>
          {/* Legenda */}
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
            {topOrigens.map((origem, oi) => (
              <div key={origem} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                <div style={{ width: 10, height: 10, borderRadius: 2, background: cores[oi % cores.length] }} />
                <span style={{ color: '#374151' }}>{origem}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// (Item 3 do CRM, 18/12/2026) funil do período pelo histórico das etapas: entraram, avançaram, perdidas e tempo médio
const NOME_SITUACAO = { 'sem etapa': 'Sem etapa', tratativa: 'Tratativa', pesquisa: 'Pesquisa', agendamento: 'Agendamento', visita: 'Visita', proposta: 'Proposta', contrato: 'Contrato', financiamento: 'Financiamento', recebimento: 'Recebimento', recebido: 'Recebido', finalizada: 'Finalizada', 'ciclo até recebido': 'Até recebido' };
function FunilPeriodo() {
  const [dias, setDias] = useState(30);
  const [corretor, setCorretor] = useState('');
  const [papel, setPapel] = useState(''); // (Itens 5 e 6) relatório separado: cliente direto ou com corretor
  const [equipe, setEquipe] = useState([]);
  const [linhas, setLinhas] = useState([]);
  const [saidas, setSaidas] = useState([]); // (Item 4) ganhos, adiados, perdidos por motivo e etapa, voltas do adiado
  const [erro, setErro] = useState('');
  useEffect(() => {
    supabase.from('perfis_equipe').select('id, nome, is_corretor, is_gerente, is_diretor').order('nome')
      .then(({ data }) => setEquipe((data || []).filter(p => p.is_corretor || p.is_gerente || p.is_diretor)));
  }, []);
  useEffect(() => {
    const ate = new Date(); const de = new Date(Date.now() - dias * 86400e3);
    const f = d => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    setErro('');
    supabase.rpc('relatorio_funil', { p_de: f(de), p_ate: f(ate), p_corretor: corretor || null, p_papel: papel || null })
      .then(({ data, error }) => { if (error) { setErro(error.message); setLinhas([]); } else setLinhas((data || []).filter(l => l.entraram || l.avancaram || l.perdidas)); });
    supabase.rpc('relatorio_saidas', { p_de: f(de), p_ate: f(ate), p_corretor: corretor || null, p_papel: papel || null })
      .then(({ data, error }) => setSaidas(error ? [] : (data || []).filter(l => l.quantidade > 0)));
  }, [dias, corretor, papel]);
  const td = { padding: '6px 8px', borderTop: '1px solid #e5e7eb', fontSize: 13 };
  return (
    <div className="dash-section" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
        <div className="dash-section-title" style={{ margin: 0 }}>Funil do período</div>
        <select value={dias} onChange={e => setDias(Number(e.target.value))} style={{ fontSize: 12 }}>
          <option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option><option value={365}>Último ano</option>
        </select>
        <select value={corretor} onChange={e => setCorretor(e.target.value)} style={{ fontSize: 12 }}>
          <option value="">Todos os corretores</option>
          {equipe.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <select value={papel} onChange={e => setPapel(e.target.value)} style={{ fontSize: 12 }}>
          <option value="">Cliente direto e com corretor</option><option value="cliente">Só cliente direto</option><option value="corretor">Só com corretor</option>
        </select>
      </div>
      {erro && <div style={{ color: '#b91c1c', fontSize: 12 }}>Não consegui ler o funil: {erro}</div>}
      {!erro && !linhas.length && <div style={{ color: '#9ca3af', fontSize: 13 }}>Nenhum movimento de etapa no período. O registro das etapas começou em 18/12/2026.</div>}
      {!!linhas.length && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ color: '#6b7280', fontSize: 12, textAlign: 'left' }}><th style={{ padding: '4px 8px' }}>Etapa</th><th>Entraram</th><th>Avançaram</th><th>Perdidas</th><th>Tempo médio</th></tr></thead>
          <tbody>
            {linhas.map(l => (
              <tr key={l.situacao} style={l.situacao === 'ciclo até recebido' ? { color: '#6b7280' } : null}>
                <td style={td}>{NOME_SITUACAO[l.situacao] || l.situacao}</td>
                <td style={td}>{l.entraram ?? ''}</td>
                <td style={td}>{l.avancaram ?? ''}</td>
                <td style={td}>{l.perdidas ?? ''}</td>
                <td style={td} title={l.media_dias_uteis != null ? `${String(l.media_dias_uteis).replace('.', ',')} dias úteis` : ''}>{l.media_dias != null ? `${String(l.media_dias).replace('.', ',')} d` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!!saidas.length && (
        <>
          <div className="dash-section-title" style={{ margin: '14px 0 6px' }}>Saídas do período</div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr style={{ color: '#6b7280', fontSize: 12, textAlign: 'left' }}><th style={{ padding: '4px 8px' }}>Saída</th><th>Motivo</th><th>Etapa em que saiu</th><th>Quantas</th></tr></thead>
            <tbody>
              {saidas.map((l, i) => (
                <tr key={i}>
                  <td style={td}>{{ ganho: 'Ganho', adiado: 'Adiado', perdido: 'Perdido', 'voltou do adiado': 'Voltou do adiado' }[l.saida] || l.saida}</td>
                  <td style={td}>{l.motivo || '—'}</td>
                  <td style={td}>{l.etapa ? (NOME_SITUACAO[l.etapa] || l.etapa) : '—'}</td>
                  <td style={td}>{l.quantidade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export default function DashboardTab({ data }) {
  const [periodo, setPeriodo] = useState('mes');
  const filtered = useMemo(() => filtrarPorPeriodo(data, periodo), [data, periodo]);

  const stats = useMemo(() => ({
    total: filtered.length,
    ativos: filtered.filter(c => c.ativo === 'S').length,
    compras: filtered.filter(c => normModalidade(c.modalidade) === 'Comprador').length,
    locacoes: filtered.filter(c => normModalidade(c.modalidade) === 'Locatário').length,
    vendas: filtered.filter(c => normModalidade(c.modalidade) === 'Vendedor').length,
    contratos: filtered.filter(c => c.contrato).length,
  }), [filtered]);

  const funilCounts = useMemo(() => {
    const counts = {};
    ETAPAS_FUNIL.forEach(e => { counts[e] = filtered.filter(c => c[e] && c.modalidade !== 'Venda').length; });
    return counts;
  }, [filtered]);

  const dadosModalidade = useMemo(() => [
    { label: 'Compra', valor: stats.compras },
    { label: 'Locação', valor: stats.locacoes },
    { label: 'Venda', valor: stats.vendas },
  ].filter(d => d.valor > 0), [stats]);

  const dadosOrigem = useMemo(() => {
    const counts = {};
    filtered.forEach(c => { if (c.origem) counts[c.origem] = (counts[c.origem] || 0) + 1; });
    return Object.entries(counts).map(([label, valor]) => ({ label, valor })).sort((a,b) => b.valor - a.valor).slice(0, 8);
  }, [filtered]);

  const ranking = useMemo(() => {
    const counts = {};
    filtered.forEach(c => {
      if (!c.corretor) return;
      if (!counts[c.corretor]) counts[c.corretor] = { tratativas: 0, contratos: 0 };
      counts[c.corretor].tratativas += 1;
      if (c.contrato) counts[c.corretor].contratos += 1;
    });
    return Object.entries(counts).map(([nome, v]) => ({ nome, ...v })).sort((a,b) => b.contratos - a.contratos || b.tratativas - a.tratativas);
  }, [filtered]);

  const maxFunil = Math.max(...Object.values(funilCounts), 1);
  const maxRanking = ranking[0]?.tratativas || 1;
  const medalhas = ['🥇','🥈','🥉'];

  return (
    <>
      <FunilPeriodo />
      {/* Filtro de período */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {PERIODOS.map(p => (
          <button key={p.value} onClick={() => setPeriodo(p.value)}
            style={{ padding: '7px 18px', borderRadius: 20, border: periodo === p.value ? '2px solid #2563eb' : '1.5px solid #e5e7eb',
              background: periodo === p.value ? '#2563eb' : 'transparent',
              color: periodo === p.value ? '#fff' : '#6b7280',
              fontWeight: periodo === p.value ? 700 : 400, fontSize: 13, cursor: 'pointer' }}>
            {p.label}
          </button>
        ))}
        <span style={{ alignSelf: 'center', fontSize: 12, color: '#9ca3af', marginLeft: 4 }}>
          {filtered.length} tratativa{filtered.length !== 1 ? 's' : ''} no período
        </span>
      </div>

      {/* Cards */}
      <div className="dash-grid">
        {[
          ['🤝', stats.total, 'Total de Tratativas', 'stat-blue'],
          ['✅', stats.ativos, 'Ativas', 'stat-green'],
          ['🛒', stats.compras, 'Compras', 'stat-blue'],
          ['🔑', stats.locacoes, 'Locações', 'stat-purple'],
          ['🏠', stats.vendas, 'Vendas', 'stat-orange'],
          ['📝', stats.contratos, 'Contratos', 'stat-green'],
        ].map(([icon, val, label, cls]) => (
          <div key={label} className="dash-card">
            <div className="dash-card-icon">{icon}</div>
            <div className={`dash-card-value ${cls}`}>{val}</div>
            <div className="dash-card-label">{label}</div>
          </div>
        ))}
      </div>

      {/* Gráfico de evolução mensal */}
      <GraficoEvolucao data={data} />

      {/* Análise por origem: conversão + evolução mensal */}
      <OrigemAnalise data={data} />

      {/* Gráficos de pizza */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div className="dash-section">
          <PizzaChart dados={dadosModalidade} titulo="Tratativas por Modalidade" />
        </div>
        <div className="dash-section">
          <PizzaChart dados={dadosOrigem} titulo="Tratativas por Aquisição" />
        </div>
      </div>

      {/* Ranking */}
      {ranking.length > 0 && (
        <div className="dash-section">
          <div className="dash-section-title">🏆 Ranking de Corretores</div>
          {ranking.map((c, i) => (
            <div key={c.nome} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <span style={{ fontSize: 20, width: 28, textAlign: 'center' }}>{medalhas[i] || `${i+1}º`}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{c.nome}</span>
                  <span style={{ fontSize: 12, color: '#6b7280' }}>{c.tratativas} tratativa{c.tratativas !== 1 ? 's' : ''} · {c.contratos} contrato{c.contratos !== 1 ? 's' : ''}</span>
                </div>
                <div style={{ background: '#e5e7eb', borderRadius: 99, height: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((c.tratativas / maxRanking) * 100)}%`, height: '100%', background: i === 0 ? '#f59e0b' : i === 1 ? '#94a3b8' : i === 2 ? '#b45309' : '#2563eb', borderRadius: 99, transition: 'width 0.4s' }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Funil (Compra + Locação) */}
      <div className="dash-section">
        <div className="dash-section-title">Funil de Conversão (Compra + Locação)</div>
        {ETAPAS_FUNIL.map(e => {
          const count = funilCounts[e];
          const pct = Math.round((count / maxFunil) * 100);
          return (
            <div key={e} className="funnel-row">
              <div className="funnel-label">{ETAPAS_LABEL[e]}</div>
              <div className="funnel-bar-wrap">
                <div className="funnel-bar-fill" style={{ width: `${Math.max(count > 0 ? 4 : 0, pct)}%` }}>
                  {count > 0 && <span className="funnel-bar-count">{count}</span>}
                </div>
              </div>
              <div className="funnel-pct">{pct}%</div>
            </div>
          );
        })}
      </div>
    </>
  );
}
