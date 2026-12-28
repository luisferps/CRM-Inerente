import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { ETAPAS_FUNIL, ETAPAS_LABEL, normModalidade } from '../constants';
import DetailPanel from './DetailPanel';
import BotaoFecharContrato from './BotaoFecharContrato';
import { linkWhats } from '../lib/telefone';

function getEtapaAtual(c) {
  for (let i = ETAPAS_FUNIL.length - 1; i >= 0; i--) {
    if (c[ETAPAS_FUNIL[i]]) return ETAPAS_FUNIL[i];
  }
  return null;
}

function modalidadeBadge(modalidade) {
  const m = normModalidade(modalidade);
  if (m === 'Vendedor') return { bg: '#dbeafe', color: '#1d4ed8' };
  if (m === 'Locador') return { bg: '#fef3c7', color: '#92400e' };
  if (m === 'Locatário') return { bg: '#ede9fe', color: '#7e22ce' };
  if (m === 'Comprador') return { bg: '#dcfce7', color: '#065f46' };
  return { bg: '#f3f4f6', color: '#6b7280' };
}

function DropdownFilter({ options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const selected = value.length > 0;
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }} onClick={e => e.stopPropagation()}>
      <button onClick={e => { e.stopPropagation(); setOpen(o => !o); }}
        style={{ padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 600, cursor: 'pointer',
          border: `1px solid ${selected ? '#2563eb' : '#d1d5db'}`,
          background: selected ? '#eff6ff' : '#f9fafb',
          color: selected ? '#2563eb' : '#9ca3af' }}>
        ▾{selected ? ` ${value.length}` : ''}
      </button>
      {open && (
        <div style={{ position: 'fixed', zIndex: 9999, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.15)', minWidth: 160, padding: 8 }}>
          <div onClick={() => { onChange([]); setOpen(false); }}
            style={{ padding: '6px 10px', fontSize: 12, cursor: 'pointer', color: '#6b7280', borderRadius: 4, marginBottom: 2 }}
            onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            Limpar filtro
          </div>
          {options.map(opt => (
            <div key={opt} onClick={() => onChange(value.includes(opt) ? value.filter(v => v !== opt) : [...value, opt])}
              style={{ padding: '6px 10px', fontSize: 12, cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6,
                background: value.includes(opt) ? '#eff6ff' : 'transparent',
                color: value.includes(opt) ? '#2563eb' : '#374151' }}
              onMouseEnter={e => e.currentTarget.style.background = value.includes(opt) ? '#dbeafe' : '#f3f4f6'}
              onMouseLeave={e => e.currentTarget.style.background = value.includes(opt) ? '#eff6ff' : 'transparent'}>
              <span style={{ fontSize: 10, width: 10 }}>{value.includes(opt) ? '✓' : ''}</span>{opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FunilInline({ cliente, onToggleFunil, podeEditar }) {
  const ref = useRef(null);
  const etapa = getEtapaAtual(cliente);

  function handleBarClick(e, etapaClicada) {
    e.stopPropagation();
    if (!podeEditar) return;
    const idxClicado = ETAPAS_FUNIL.indexOf(etapaClicada);
    const idxAtual = etapa ? ETAPAS_FUNIL.indexOf(etapa) : -1;
    const novoIdx = idxClicado === idxAtual ? idxClicado - 1 : idxClicado;
    const updates = {};
    ETAPAS_FUNIL.forEach((e, i) => { updates[e] = i <= novoIdx; });
    onToggleFunil(cliente.id, updates);
  }

  return (
    <div ref={ref} style={{ position: 'relative' }} onClick={e => e.stopPropagation()}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 22, cursor: podeEditar ? 'pointer' : 'default', marginBottom: 2 }}>
        {ETAPAS_FUNIL.map((e, i) => {
          const etapaIdx = etapa ? ETAPAS_FUNIL.indexOf(etapa) : -1;
          const ativa = i <= etapaIdx;
          const altura = 4 + (i * (18 / (ETAPAS_FUNIL.length - 1)));
          const intensidade = Math.round(180 - (i * (120 / (ETAPAS_FUNIL.length - 1))));
          return (
            <div key={e} title={ETAPAS_LABEL[e]}
              onClick={ev => handleBarClick(ev, e)}
              onMouseEnter={ev => { if (podeEditar) ev.currentTarget.style.opacity = '0.7'; }}
              onMouseLeave={ev => { ev.currentTarget.style.opacity = '1'; }}
              style={{ width: 9, borderRadius: 2, height: `${altura}px`, transition: 'all 0.15s',
                background: ativa ? (i === ETAPAS_FUNIL.length - 1 ? '#16a34a' : `rgb(${intensidade}, ${intensidade + 20}, 255)`) : '#e5e7eb',
                cursor: podeEditar ? 'pointer' : 'default' }} />
          );
        })}
      </div>
      <div style={{ fontSize: 10, color: '#9ca3af' }}>{etapa ? ETAPAS_LABEL[etapa] : <span style={{ color: '#d1d5db' }}>—</span>}</div>
    </div>
  );
}

function corretorDaEstrela(c) {
  const divT = Array.isArray(c.tratativa_divisao) ? c.tratativa_divisao : [];
  const donoT = divT.find(d => d.id === c.tratativa_dono_edicao);
  if (donoT && donoT.nome) return donoT.nome;
  const divC = Array.isArray(c.captacao_divisao) ? c.captacao_divisao : [];
  const donoC = divC.find(d => d.tipo !== 'externo' && d.id === c.captacao_dono_edicao);
  if (donoC && donoC.nome) return donoC.nome;
  return c.corretor || '';
}

export default function CRMTab({ data, todosData, onOpenModal, onDelete, onToggleFunil, onNovaNegociacao, isGerente, podeContrato, filtroClienteNome, onLimparFiltro }) {
  const [search, setSearch] = useState('');
  const [filterOrigem, setFilterOrigem] = useState('');
  const [filterModalidade, setFilterModalidade] = useState([]);
  const [filterImovel, setFilterImovel] = useState([]);
  const [filterLocalizacao, setFilterLocalizacao] = useState([]);
  const [filterCorretor, setFilterCorretor] = useState([]);
  const [filterFunil, setFilterFunil] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroParcerias, setFiltroParcerias] = useState(false);
  const [filterParceria, setFilterParceria] = useState([]);
  const [buscarEmTodas, setBuscarEmTodas] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [origens, setOrigens] = useState([]);
  const [sortCol, setSortCol] = useState('');
  const [sortDir, setSortDir] = useState('asc');

  useEffect(() => {
    supabase.from('configuracoes').select('chave, valor').then(({ data }) => {
      if (data) data.forEach(row => { if (row.chave === 'origens') setOrigens(row.valor); });
    });
  }, []);

  const modalidadesUnicas = useMemo(() => [...new Set(data.map(c => c.modalidade).filter(Boolean))].sort(), [data]);
  const imoveisUnicos = useMemo(() => [...new Set(data.map(c => c.imovel).filter(Boolean))].sort(), [data]);
  const localizacoesUnicas = useMemo(() => [...new Set(data.map(c => c.localizacao).filter(Boolean))].sort(), [data]);
  const corretoresUnicos = useMemo(() => [...new Set(data.map(c => corretorDaEstrela(c)).filter(Boolean))].sort(), [data]);
  const etapasUnicas = useMemo(() => ETAPAS_FUNIL.filter(e => data.some(c => c[e])).map(e => ETAPAS_LABEL[e]), [data]);

  function toggleSort(col) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('asc'); }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const fonte = buscarEmTodas ? todosData.filter(c => !c.captado) : data;
    let result = fonte.filter(c =>
      (!q ||
        c.nome.toLowerCase().includes(q) ||
        (c.telefone || '').includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (buscarEmTodas && (
          (c.imovel || '').toLowerCase().includes(q) ||
          (c.localizacao || '').toLowerCase().includes(q) ||
          (c.detalhes || '').toLowerCase().includes(q) ||
          (c.detalhes_externos || '').toLowerCase().includes(q) ||
          (c.valor ? String(c.valor) : '').includes(q)
        ))
      ) &&
      (!filterOrigem || c.origem === filterOrigem) &&
      (filterModalidade.length === 0 || filterModalidade.includes(c.modalidade)) &&
      (filterImovel.length === 0 || filterImovel.includes(c.imovel)) &&
      (filtroTipo === 'todos' || (filtroTipo === 'corretores' ? c.is_corretor : !c.is_corretor)) &&
      (!filtroParcerias || c.solicitar_parceria) &&
      (filterParceria.length === 0 || (filterParceria.includes('🤝 Sim') ? c.solicitar_parceria : !c.solicitar_parceria)) &&
      (filterCorretor.length === 0 || filterCorretor.includes(corretorDaEstrela(c))) &&
      (filterLocalizacao.length === 0 || filterLocalizacao.includes(c.localizacao)) &&
      (filterFunil.length === 0 || filterFunil.some(f => { const e = getEtapaAtual(c); return e && ETAPAS_LABEL[e] === f; }))
    );
    if (sortCol) {
      result = [...result].sort((a, b) => {
        if (sortCol === 'valor') {
          const va = Number(a.valor) || 0;
          const vb = Number(b.valor) || 0;
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        const getVal = c => sortCol === 'funil' ? ETAPAS_FUNIL.indexOf(getEtapaAtual(c)).toString() : (c[sortCol] || '').toString().toLowerCase();
        return sortDir === 'asc' ? getVal(a).localeCompare(getVal(b), 'pt-BR') : getVal(b).localeCompare(getVal(a), 'pt-BR');
      });
    }
    return result;
  }, [data, todosData, buscarEmTodas, search, filterOrigem, filterModalidade, filterImovel, filtroTipo, filtroParcerias, filterParceria, filterCorretor, filterLocalizacao, filterFunil, sortCol, sortDir]);

  const selected = data.find(c => c.id === selectedId) || null;

  async function handleDelete(id) {
    if (onDelete) await onDelete(id);
    setConfirmDelete(null);
    setSelectedId(null);
  }

  function SortTh({ col, label, children }) {
    const active = sortCol === col;
    return (
      <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: active ? '#2563eb' : '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', userSelect: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span onClick={() => toggleSort(col)} style={{ cursor: 'pointer' }}>{label} {active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
          {children}
        </div>
      </th>
    );
  }

  return (
    <>
      {filtroClienteNome && (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '10px 16px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
          <span>Mostrando tratativas de: <strong>{filtroClienteNome}</strong></span>
          <button onClick={onLimparFiltro} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>✕ Ver todas</button>
        </div>
      )}

      <div className="toolbar">
        <input className="input-search" placeholder="🔍  Buscar por nome, telefone ou email..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="input-sm" value={filterOrigem} onChange={e => setFilterOrigem(e.target.value)}>
          <option value="">Todas aquisições</option>
          {origens.map(o => <option key={o}>{o}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[['todos','Todos'],['clientes','Clientes'],['corretores','Corretores']].map(([val, label]) => (
            <button key={val} onClick={() => setFiltroTipo(val)}
              style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${filtroTipo === val ? '#2563eb' : '#e5e7eb'}`, background: filtroTipo === val ? '#eff6ff' : '#fff', color: filtroTipo === val ? '#2563eb' : '#6b7280', fontSize: 12, fontWeight: filtroTipo === val ? 700 : 400, cursor: 'pointer' }}>
              {label}
            </button>
          ))}
          <button onClick={() => setFiltroParcerias(p => !p)}
            style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${filtroParcerias ? '#7c3aed' : '#e5e7eb'}`, background: filtroParcerias ? '#f5f3ff' : '#fff', color: filtroParcerias ? '#7c3aed' : '#6b7280', fontSize: 12, fontWeight: filtroParcerias ? 700 : 400, cursor: 'pointer' }}>
            🤝 Parcerias
          </button>
        </div>
        {onOpenModal && <button className="btn btn-primary" onClick={() => onOpenModal('new')}>+ Nova Tratativa</button>}
        <button onClick={() => { setBuscarEmTodas(b => !b); }}
          title="Buscar também em tratativas finalizadas"
          style={{ padding: '7px 14px', borderRadius: 7, border: `1px solid ${buscarEmTodas ? '#f59e0b' : '#e5e7eb'}`, background: buscarEmTodas ? '#fffbeb' : '#fff', color: buscarEmTodas ? '#b45309' : '#6b7280', fontSize: 12, fontWeight: buscarEmTodas ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          🔎 {buscarEmTodas ? 'Buscando em todas' : 'Incluir finalizadas'}
        </button>
      </div>

      <div className="layout-with-panel">
        <div className="panel-main">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <SortTh col="nome" label="Nome" />
                  <SortTh col="imovel" label="Imóvel">
                    <DropdownFilter options={imoveisUnicos} value={filterImovel} onChange={setFilterImovel} />
                  </SortTh>
                  <SortTh col="modalidade" label="Modalidade">
                    <DropdownFilter options={modalidadesUnicas} value={filterModalidade} onChange={setFilterModalidade} />
                  </SortTh>
                  <SortTh col="valor" label="Valor" />
                  <SortTh col="corretor" label="Corretor">
                    <DropdownFilter options={corretoresUnicos} value={filterCorretor} onChange={setFilterCorretor} />
                  </SortTh>
                  <SortTh col="localizacao" label="Localização">
                    <DropdownFilter options={localizacoesUnicas} value={filterLocalizacao} onChange={setFilterLocalizacao} />
                  </SortTh>
                  <SortTh col="funil" label="Funil">
                    <DropdownFilter options={etapasUnicas} value={filterFunil} onChange={setFilterFunil} />
                  </SortTh>
                  <SortTh col="solicitar_parceria" label="Parceria">
                    <DropdownFilter options={['🤝 Sim', '— Não']} value={filterParceria} onChange={setFilterParceria} />
                  </SortTh>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan={8}><div className="empty-state">Nenhuma tratativa encontrada.</div></td></tr>
                )}
                {filtered.map(c => {
                  const modColors = modalidadeBadge(c.modalidade);
                  return (
                    <tr key={c.id} className={selectedId === c.id ? 'selected' : ''}
                      onClick={() => setSelectedId(selectedId === c.id ? null : c.id)}>
                      <td>
                        <div className="td-name">{c.nome}</div>
                        {c.is_corretor && <div style={{ fontSize: 10, color: '#c2410c', background: '#fff7ed', display: 'inline-block', padding: '1px 5px', borderRadius: 4, marginTop: 2 }}>Corretor</div>}
                      </td>
                      <td className="td-muted">{c.imovel || '—'}</td>
                      <td>{c.modalidade ? <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: modColors.bg, color: modColors.color }}>{c.modalidade}</span> : '—'}</td>
                      <td style={{ fontWeight: 600, color: '#059669' }}>{c.valor !== '' && c.valor !== null && c.valor !== undefined ? (Number(c.valor) === 0 ? 'Em aberto' : `R$ ${Number(c.valor).toLocaleString('pt-BR')}`) : '—'}</td>
                      <td className="td-muted">{corretorDaEstrela(c) || '—'}</td>
                      <td className="td-muted" title={c.localizacao || ''} style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.localizacao || '—'}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <FunilInline cliente={c} onToggleFunil={onToggleFunil} podeEditar={!!onOpenModal} />
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        {onOpenModal ? (
                          <button onClick={() => onToggleFunil(c.id, { solicitar_parceria: !c.solicitar_parceria })}
                            style={{ padding: '3px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, cursor: 'pointer', border: 'none',
                              background: c.solicitar_parceria ? '#f5f3ff' : '#f9fafb',
                              color: c.solicitar_parceria ? '#7c3aed' : '#9ca3af',
                              outline: c.solicitar_parceria ? '1px solid #ddd6fe' : '1px solid #e5e7eb' }}>
                            {c.solicitar_parceria ? '🤝 Sim' : '— Não'}
                          </button>
                        ) : (
                          c.solicitar_parceria
                            ? <span style={{ padding: '3px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#f5f3ff', color: '#7c3aed', border: '1px solid #ddd6fe' }}>🤝 Sim</span>
                            : <span style={{ color: '#e5e7eb', fontSize: 12 }}>—</span>
                        )}
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <BotaoFecharContrato neg={c} podeContrato={podeContrato} variant="row" />
                          {onOpenModal && <button className="btn btn-ghost btn-sm" onClick={() => onOpenModal(c)}>Editar</button>}
                          {onDelete && <button className="btn btn-danger btn-sm btn-icon" onClick={() => setConfirmDelete(c.id)}>✕</button>}
                          {c.telefone && (
                            <a href={linkWhats(c.telefone)} target="_blank" rel="noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 6, background: '#25d366', textDecoration: 'none', color: '#fff', fontSize: 13, fontWeight: 700 }}>
                              WA
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {selected && (
          <DetailPanel
            cliente={selected}
            onEdit={c => onOpenModal && onOpenModal(c)}
            onDelete={id => setConfirmDelete(id)}
            onToggleFunil={onToggleFunil}
            onClose={() => setSelectedId(null)}
            onNovaNegociacao={onNovaNegociacao}
            podeEditar={!!onOpenModal}
          />
        )}
      </div>

      {confirmDelete && onDelete && (
        <div className="modal-overlay">
          <div className="confirm-dialog">
            <div className="confirm-icon">⚠️</div>
            <div className="confirm-title">Confirmar exclusão</div>
            <div className="confirm-text">Esta ação não pode ser desfeita.</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancelar</button>
              <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete)}>Excluir</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
