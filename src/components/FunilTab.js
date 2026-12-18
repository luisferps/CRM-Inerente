import { useState, useRef, useEffect } from 'react';
import AmpulhetaAprovacao from './AmpulhetaAprovacao';
import { ETAPAS_FUNIL, ETAPAS_LABEL, ETAPAS_CAPTACAO, ETAPAS_CAPTACAO_LABEL, normModalidade, ehCaptacao } from '../constants';
import { supabase } from '../supabaseClient';
import BotaoFecharContrato from './BotaoFecharContrato';

function corretorDaEstrela(c) {
  const divT = Array.isArray(c.tratativa_divisao) ? c.tratativa_divisao : [];
  const donoT = divT.find(d => d.id === c.tratativa_dono_edicao);
  if (donoT && donoT.nome) return donoT.nome;
  const divC = Array.isArray(c.captacao_divisao) ? c.captacao_divisao : [];
  const donoC = divC.find(d => d.tipo !== 'externo' && d.id === c.captacao_dono_edicao);
  if (donoC && donoC.nome) return donoC.nome;
  return c.corretor || '';
}

function getEtapaAtual(c, etapas = ETAPAS_FUNIL) {
  for (let i = etapas.length - 1; i >= 0; i--) {
    if (c[etapas[i]]) return etapas[i];
  }
  return null;
}

const CORES_COMPRA = {
  tratativa:    { bg: '#f0fdf4', border: '#bbf7d0', dot: '#4ade80', text: '#15803d' },
  pesquisa:     { bg: '#dcfce7', border: '#86efac', dot: '#22c55e', text: '#16a34a' },
  agendamento:  { bg: '#d1fae5', border: '#6ee7b7', dot: '#10b981', text: '#059669' },
  visita:       { bg: '#a7f3d0', border: '#34d399', dot: '#059669', text: '#047857' },
  proposta:     { bg: '#6ee7b7', border: '#10b981', dot: '#047857', text: '#065f46' },
  contrato:     { bg: '#34d399', border: '#059669', dot: '#065f46', text: '#064e3b' },
  financiamento:{ bg: '#10b981', border: '#047857', dot: '#064e3b', text: '#fff' },
  recebimento:  { bg: '#059669', border: '#065f46', dot: '#064e3b', text: '#fff' },
};

const CORES_CAPTACAO = {
  tratativa:    { bg: '#fff7ed', border: '#fed7aa', dot: '#fdba74', text: '#c2410c' },
  agendamento:  { bg: '#ffedd5', border: '#fdba74', dot: '#fb923c', text: '#c2410c' },
  visita:       { bg: '#fed7aa', border: '#fb923c', dot: '#f97316', text: '#9a3412' },
  proposta:     { bg: '#fdba74', border: '#f97316', dot: '#ea580c', text: '#7c2d12' },
  contrato:     { bg: '#fb923c', border: '#ea580c', dot: '#9a3412', text: '#fff' },
};

const CORES_LOCACAO = {
  tratativa:    { bg: '#f5f3ff', border: '#ddd6fe', dot: '#c4b5fd', text: '#6d28d9' },
  pesquisa:     { bg: '#ede9fe', border: '#c4b5fd', dot: '#a78bfa', text: '#5b21b6' },
  agendamento:  { bg: '#e0d9fb', border: '#a78bfa', dot: '#7c3aed', text: '#4c1d95' },
  visita:       { bg: '#d4c9f8', border: '#7c3aed', dot: '#6d28d9', text: '#4c1d95' },
  proposta:     { bg: '#c4b5fd', border: '#6d28d9', dot: '#5b21b6', text: '#3b0764' },
  contrato:     { bg: '#a78bfa', border: '#5b21b6', dot: '#4c1d95', text: '#fff' },
  financiamento:{ bg: '#8b5cf6', border: '#4c1d95', dot: '#3b0764', text: '#fff' },
  recebimento:  { bg: '#7c3aed', border: '#3b0764', dot: '#2e1065', text: '#fff' },
};

const ICONS = {
  tratativa: '💬', pesquisa: '🔍', agendamento: '📅', visita: '🏠',
  proposta: '📋', contrato: '✍️', financiamento: '🏦', recebimento: '🕐',
};

// Link de WhatsApp a partir do telefone do cliente (trata DDI 55).
function whatsappLink(phone) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith('55') ? digits : '55' + digits}`;
}

function KanbanFunil({ titulo, data, coresMap, onOpenModal, onMoverCard, podeContrato, perfil, onAplicado, acompanhados, etapas = ETAPAS_FUNIL, rotulos = ETAPAS_LABEL, rotuloContrato = 'Contratos' }) {
  const ativos = data.filter(c => c.ativo === 'S' && !c.recebido && !c.captado);
  const porEtapa = {};
  etapas.forEach(e => { porEtapa[e] = []; });
  ativos.forEach(c => {
    const e = getEtapaAtual(c, etapas);
    if (e) porEtapa[e].push(c);
  });
  const semEtapa = ativos.filter(c => !getEtapaAtual(c, etapas));
  const total = ativos.filter(c => getEtapaAtual(c, etapas)).length;

  const dragCard = useRef(null);
  const [dragOver, setDragOver] = useState(null);

  async function handleDrop(etapaDestino) {
    if (!dragCard.current) return;
    const card = dragCard.current;
    dragCard.current = null;
    setDragOver(null);
    if (getEtapaAtual(card, etapas) === etapaDestino) return;
    const updates = {};
    etapas.forEach(e => { updates[e] = false; });
    const idx = etapas.indexOf(etapaDestino);
    etapas.slice(0, idx + 1).forEach(e => { updates[e] = true; });
    await supabase.from('negociacoes').update(updates).eq('id', card.id);
    if (onMoverCard) onMoverCard(card.id, updates);
  }

  return (
    <div style={{ marginBottom: 40 }}>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{titulo}</h3>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '6px 14px', fontSize: 12 }}>
          <span style={{ color: '#9ca3af' }}>Em andamento </span>
          <span style={{ fontWeight: 700, color: '#2563eb', fontSize: 16 }}>{total}</span>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '6px 14px', fontSize: 12 }}>
          <span style={{ color: '#9ca3af' }}>{rotuloContrato} </span>
          <span style={{ fontWeight: 700, color: '#059669', fontSize: 16 }}>{porEtapa['contrato']?.length || 0}</span>
        </div>
      </div>

      <div style={{ overflowX: 'auto', paddingBottom: 12 }}>
        <div style={{ display: 'flex', gap: 0, minWidth: 'max-content' }}>
          {etapas.map((etapa, idx) => {
            const clientes = porEtapa[etapa] || [];
            const colors = coresMap[etapa];
            const isDragOver = dragOver === etapa;
            return (
              <div key={etapa} style={{ display: 'flex', alignItems: 'flex-start' }}>
                <div style={{ width: 175 }}
                  onDragOver={e => { e.preventDefault(); setDragOver(etapa); }}
                  onDragLeave={() => setDragOver(null)}
                  onDrop={() => handleDrop(etapa)}>
                  <div style={{ background: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '10px 10px 0 0', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ fontSize: 14 }}>{ICONS[etapa]}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: colors.text }}>{rotulos[etapa]}</span>
                    </div>
                    <span style={{ background: colors.dot, color: '#fff', borderRadius: 20, padding: '1px 6px', fontSize: 10, fontWeight: 700 }}>{clientes.length}</span>
                  </div>
                  <div style={{
                    background: isDragOver ? (colors.bg) : colors.bg,
                    border: `${isDragOver ? '2px dashed' : '1px solid'} ${isDragOver ? colors.dot : colors.border}`,
                    borderTop: `2px solid ${colors.dot}`,
                    borderRadius: '0 0 10px 10px', minHeight: 250, padding: 8,
                    display: 'flex', flexDirection: 'column', gap: 6,
                    transition: 'all 0.15s',
                  }}>
                    {clientes.length === 0 && !isDragOver && <div style={{ textAlign: 'center', color: '#d1d5db', fontSize: 24, marginTop: 30 }}>—</div>}
                    {isDragOver && clientes.length === 0 && <div style={{ textAlign: 'center', color: colors.dot, fontSize: 13, marginTop: 30, fontWeight: 600 }}>Soltar aqui</div>}
                    {clientes.map(c => {
                      const wa = whatsappLink(c.telefone);
                      return (
                      <div key={c.id}
                        draggable
                        onDragStart={() => { dragCard.current = c; }}
                        onDragEnd={() => { dragCard.current = null; setDragOver(null); }}
                        onClick={() => onOpenModal && onOpenModal(c)}
                        onMouseEnter={e => e.currentTarget.style.boxShadow = '0 3px 10px rgba(0,0,0,0.12)'}
                        onMouseLeave={e => e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)'}
                        style={{ background: '#fff', border: `1px solid ${colors.border}`, borderLeft: `3px solid ${colors.dot}`, borderRadius: 7, padding: '8px 10px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', cursor: 'grab', userSelect: 'none' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          <div style={{ width: 26, height: 26, borderRadius: '50%', background: colors.dot, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                            {c.nome.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#1a1a2e', lineHeight: 1.3, flex: 1 }}>
                            {c.nome.split(' ').slice(0, 2).join(' ')}
                            {acompanhados && acompanhados.has(String(c.cliente_real_id)) && <span title="Acompanhado pela IA no WhatsApp" style={{ marginLeft: 4 }}>🤖</span>}
                            {(c.is_corretor || c.papel === 'corretor_cliente' || c.papel === 'corretor_imovel') && <span title="Atendimento com corretor parceiro" style={{ marginLeft: 4, fontSize: 9, fontWeight: 700, color: '#c2410c', background: '#ffedd5', padding: '1px 5px', borderRadius: 4, verticalAlign: 'middle' }}>Corretor</span>}
                            {c.e_construtora && <span title="Construtora ou dona do imóvel" style={{ marginLeft: 4, fontSize: 9, fontWeight: 700, color: '#1e40af', background: '#dbeafe', padding: '1px 5px', borderRadius: 4, verticalAlign: 'middle' }}>Construtora</span>}
                            <AmpulhetaAprovacao clienteId={c.id} perfil={perfil} onAplicado={onAplicado} />
                          </div>
                          {wa && (
                            <a href={wa} target="_blank" rel="noreferrer"
                              onClick={e => e.stopPropagation()}
                              title="Abrir no WhatsApp"
                              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: 5, background: '#25d366', color: '#fff', fontSize: 11, fontWeight: 700, textDecoration: 'none', flexShrink: 0 }}>
                              💬
                            </a>
                          )}
                        </div>
                        <div style={{ fontSize: 10, color: '#6b7280', marginBottom: 2 }}>{c.imovel || '—'}</div>
                        {corretorDaEstrela(c) && <div style={{ fontSize: 10, color: '#6b7280', marginBottom: 2 }}>👤 {corretorDaEstrela(c)}</div>}
                        {c.valor !== '' && c.valor !== null && c.valor !== undefined && (
                          <div style={{ fontSize: 11, color: '#059669', fontWeight: 700 }}>
                            {Number(c.valor) === 0 ? 'Em aberto' : `R$ ${Number(c.valor).toLocaleString('pt-BR')}`}
                          </div>
                        )}
                        {c.proxima_acao && <div style={{ marginTop: 4, fontSize: 10, color: '#6b7280', background: '#f9fafb', borderRadius: 4, padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🎯 {c.proxima_acao}</div>}
                        <div style={{ marginTop: 4, fontSize: 9, color: '#d1d5db', textAlign: 'right' }}>⠿ arrastar</div>
                        <BotaoFecharContrato neg={c} podeContrato={podeContrato} variant="card" />
                      </div>
                    );})}
                  </div>
                </div>
                {idx < etapas.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', paddingTop: 18, color: '#d1d5db', fontSize: 18, margin: '0 -1px' }}>›</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {semEtapa.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sem etapa</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {semEtapa.map(c => (
              <div key={c.id} onClick={() => onOpenModal && onOpenModal(c)}
                style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: '5px 10px', fontSize: 11, color: '#6b7280', cursor: 'pointer' }}>
                {c.nome.split(' ').slice(0,2).join(' ')}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FunilTab({ data, onOpenModal, onMoverCard, abaFunil, onSetAbaFunil, podeContrato, perfil, onReload }) {
  const aba = abaFunil || 'compra';
  // (Itens 5 e 6 do CRM, 18/12/2026) um funil só, com filtro: cliente direto ou com corretor (papel da negociação)
  const [papel, setPapel] = useState('todos');
  const comCorretor = c => c.papel === 'corretor_cliente' || c.papel === 'corretor_imovel';
  const doPapel = c => papel === 'todos' || (papel === 'corretor' ? comCorretor(c) : !comCorretor(c));
  const compras = data.filter(c => normModalidade(c.modalidade) === 'Comprador' && doPapel(c));
  const locacoes = data.filter(c => normModalidade(c.modalidade) === 'Locatário' && doPapel(c));
  const captacoes = data.filter(c => ehCaptacao(c.modalidade) && doPapel(c)); // (Luis 18/12 06h57) quem tem o imóvel
  const [acompanhados, setAcompanhados] = useState(null);
  useEffect(() => {
    supabase.from('crm_acompanhamento').select('cliente_id').eq('ativo', true)
      .then(({ data: rows }) => setAcompanhados(new Set((rows || []).map(r => String(r.cliente_id)))));
  }, [data]);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        {[['compra','🛒 Compra', compras.filter(c => c.ativo === 'S').length],['locacao','🔑 Locação', locacoes.filter(c => c.ativo === 'S').length],['captacao','🏠 Captação', captacoes.filter(c => c.ativo === 'S' && !c.captado).length]].map(([key, label, count]) => (
          <button key={key} onClick={() => onSetAbaFunil && onSetAbaFunil(key)}
            style={{ padding: '8px 20px', borderRadius: 8, border: `2px solid ${aba === key ? ({ compra: '#059669', locacao: '#7c3aed', captacao: '#ea580c' })[key] : '#e5e7eb'}`,
              background: aba === key ? ({ compra: '#f0fdf4', locacao: '#f5f3ff', captacao: '#fff7ed' })[key] : '#fff',
              color: aba === key ? ({ compra: '#059669', locacao: '#7c3aed', captacao: '#ea580c' })[key] : '#6b7280',
              fontWeight: aba === key ? 700 : 500, fontSize: 14, cursor: 'pointer' }}>
            {label} <span style={{ marginLeft: 6, fontWeight: 700 }}>{count}</span>
          </button>
        ))}
        <span style={{ flex: 1 }} />
        {[['todos', 'Todos'], ['cliente', 'Cliente direto'], ['corretor', 'Com corretor']].map(([k, rot]) => (
          <button key={k} onClick={() => setPapel(k)}
            style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${papel === k ? '#2563eb' : '#e5e7eb'}`, background: papel === k ? '#eff6ff' : '#fff', color: papel === k ? '#1d4ed8' : '#6b7280', fontSize: 13, fontWeight: papel === k ? 600 : 500, cursor: 'pointer' }}>
            {rot}
          </button>
        ))}
      </div>
      {aba === 'compra' && <KanbanFunil titulo="Funil de Compra" data={compras} coresMap={CORES_COMPRA} onOpenModal={onOpenModal} onMoverCard={onMoverCard} podeContrato={podeContrato} perfil={perfil} onAplicado={onReload} acompanhados={acompanhados} />}
      {aba === 'locacao' && <KanbanFunil titulo="Funil de Locação" data={locacoes} coresMap={CORES_LOCACAO} onOpenModal={onOpenModal} onMoverCard={onMoverCard} podeContrato={podeContrato} perfil={perfil} onAplicado={onReload} acompanhados={acompanhados} />}
      {aba === 'captacao' && <KanbanFunil titulo="Funil de Captação" data={captacoes} coresMap={CORES_CAPTACAO} etapas={ETAPAS_CAPTACAO} rotulos={ETAPAS_CAPTACAO_LABEL} rotuloContrato="Autorizações" onOpenModal={onOpenModal} onMoverCard={onMoverCard} podeContrato={podeContrato} perfil={perfil} onAplicado={onReload} acompanhados={acompanhados} />}
    </div>
  );
}
