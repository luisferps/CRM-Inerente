// (Itens 5 e 6 do CRM, fase 4, Luis 18/12/2026 06h00) imóveis apresentados, marca do contato, ficha do corretor parceiro
// e corretor da outra ponta. Desenho em documentos/arquitetura/CRM-VERSAO-FINAL.md (repositório Agentes-de-Whatsapp).
import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const quando = t => t ? new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }) : '';
const reais = v => v ? 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '';
const ORIGEM = { pediu_anuncio: 'pela IA (pediu pelo anúncio)', luis: 'por Luis Fernando', mercado: 'pelo Mercado (corretor)', casamento: 'pelo casamento', outro: '' };
export const REACOES = [
  { v: 'gostou', nome: 'Gostou', cor: '#047857', fundo: '#ecfdf5' },
  { v: 'nao_serviu', nome: 'Não serviu', cor: '#b91c1c', fundo: '#fee2e2' },
  { v: 'quer_visitar', nome: 'Quer visitar', cor: '#047857', fundo: '#d1fae5' },
  { v: 'visitou', nome: 'Visitou', cor: '#1e40af', fundo: '#dbeafe' },
  { v: 'proposta', nome: 'Proposta', cor: '#7c2d12', fundo: '#ffedd5' },
];
const MOTIVOS = { preco: 'preço', localizacao: 'localização', tamanho: 'tamanho', estado: 'estado do imóvel', outro_perfil: 'outro perfil' };
export const AVANCOU = ['gostou', 'quer_visitar', 'visitou', 'proposta'];

// lista de imóveis mandados à pessoa, com a reação dela
export function ImoveisApresentados({ clienteId, podeEditar }) {
  const [lista, setLista] = useState([]);
  const [erro, setErro] = useState('');
  async function carregar() {
    if (!clienteId) return;
    const { data, error } = await supabase.from('imoveis_apresentados').select('id, imovel_codigo, titulo, link, origem, autor, enviado_em, envios, preco_enviado, reacao, reacao_motivo, reacao_autor').eq('cliente_id', clienteId).order('enviado_em', { ascending: false }).limit(50);
    if (error) setErro('Não consegui ler a lista: ' + error.message); else { setErro(''); setLista(data || []); }
  }
  useEffect(() => { carregar(); }, [clienteId]); // carregar só depende do cliente
  async function reagir(item, reacao) {
    let motivo = null;
    if (reacao === 'nao_serviu') {
      const r = window.prompt('Por que não serviu? Escreva: preço, localização, tamanho, estado ou outro perfil', 'preço');
      if (r === null) return;
      const n = r.toLowerCase();
      motivo = /pre/.test(n) ? 'preco' : /local|long|bairro|setor/.test(n) ? 'localizacao' : /tama|pequen|grand|metr/.test(n) ? 'tamanho' : /estad|reform|conserv/.test(n) ? 'estado' : 'outro_perfil';
    }
    const { error } = await supabase.from('imoveis_apresentados').update({ reacao: reacao || null, reacao_motivo: motivo }).eq('id', item.id);
    if (error) { alert('Não consegui salvar a reação: ' + error.message); return; }
    carregar();
  }
  if (!clienteId || (!lista.length && !erro)) return null;
  return (
    <div className="panel-field">
      <div className="panel-field-label">🏠 Imóveis apresentados ({lista.length})</div>
      {erro && <div style={{ color: '#b91c1c', fontSize: 12 }}>{erro}</div>}
      {lista.map(m => {
        const r = REACOES.find(x => x.v === m.reacao);
        return (
          <div key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f3f4f6', padding: '6px 0', fontSize: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: '#111827' }}>{m.link ? <a href={m.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{[m.imovel_codigo, m.titulo].filter(Boolean).join(' ') || 'Imóvel'}</a> : [m.imovel_codigo, m.titulo].filter(Boolean).join(' ')}</div>
              <div style={{ color: '#6b7280' }}>Mandado {ORIGEM[m.origem] || ''} · {quando(m.enviado_em)}{m.envios > 1 ? ` · ${m.envios} vezes` : ''}{m.preco_enviado ? ' · ' + reais(m.preco_enviado) : ''}</div>
            </div>
            {podeEditar ? (
              <select value={m.reacao || ''} onChange={e => reagir(m, e.target.value)} style={{ fontSize: 12, maxWidth: 150, color: r ? r.cor : '#6b7280', background: r ? r.fundo : '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: '3px 6px' }}>
                <option value="">Marcar reação</option>
                {REACOES.map(x => <option key={x.v} value={x.v}>{x.nome}{x.v === 'nao_serviu' && m.reacao === 'nao_serviu' && m.reacao_motivo ? ': ' + MOTIVOS[m.reacao_motivo] : ''}</option>)}
              </select>
            ) : r ? <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, color: r.cor, background: r.fundo, whiteSpace: 'nowrap' }}>{r.nome}{m.reacao === 'nao_serviu' && m.reacao_motivo ? ': ' + MOTIVOS[m.reacao_motivo] : ''}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

// marca do contato no cadastro: corretor, construtora ou dona, ou nenhuma; a correção de quem está logado vale para sempre
export function MarcaContato({ clienteId, podeEditar }) {
  const [c, setC] = useState(null);
  async function carregar() {
    if (!clienteId) return;
    const { data } = await supabase.from('clientes').select('is_corretor, e_construtora, marca_conferida_em, marca_conferida_por').eq('id', clienteId).maybeSingle();
    setC(data || null);
  }
  useEffect(() => { carregar(); }, [clienteId]); // carregar só depende do cliente
  if (!c) return null;
  const atual = c.e_construtora ? 'construtora' : c.is_corretor ? 'corretor' : 'nenhuma';
  async function marcar(m) {
    if (m === atual) return;
    const { error } = await supabase.from('clientes').update({ is_corretor: m === 'corretor', e_construtora: m === 'construtora' }).eq('id', clienteId);
    if (error) { alert('Não consegui salvar a marca: ' + error.message); return; }
    carregar();
  }
  const botao = (m, nome) => (
    <button key={m} type="button" disabled={!podeEditar} onClick={() => marcar(m)}
      style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, border: '1px solid ' + (atual === m ? '#2563eb' : '#d1d5db'), background: atual === m ? '#eff6ff' : '#fff', color: atual === m ? '#1d4ed8' : '#374151', cursor: podeEditar ? 'pointer' : 'default' }}>{nome}</button>
  );
  return (
    <div className="panel-field">
      <div className="panel-field-label">🏷️ Quem é</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
        {botao('corretor', 'É corretor')}{botao('construtora', 'É construtora ou dona')}{botao('nenhuma', 'Nenhum')}
        <span style={{ fontSize: 11, color: '#6b7280' }}>{c.marca_conferida_em ? `Conferido por ${c.marca_conferida_por || 'alguém da equipe'} em ${quando(c.marca_conferida_em)}` : 'Marcado pelo sistema · ainda não conferido'}</span>
      </div>
    </div>
  );
}

// ficha do corretor parceiro, por regra e sem IA: imobiliária, desde quando, materiais, visitas, propostas, negócios, o que não serviu
export function FichaCorretor({ clienteId, podeEditar }) {
  const [d, setD] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  async function carregar() {
    if (!clienteId) return;
    const [{ data: cli }, { data: aps }, { data: negs }, { data: emps }] = await Promise.all([
      supabase.from('clientes').select('is_corretor, empresa_id, created_at').eq('id', clienteId).maybeSingle(),
      supabase.from('imoveis_apresentados').select('imovel_codigo, titulo, primeiro_envio_em, enviado_em, reacao').eq('cliente_id', clienteId),
      supabase.from('negociacoes').select('visita, proposta, recebido, ultimo_contato, created_at').eq('cliente_id', clienteId),
      supabase.from('crm_empresas').select('id, nome').order('nome'),
    ]);
    setEmpresas(emps || []);
    if (!cli || !cli.is_corretor) { setD(null); return; }
    const a = aps || [], n = negs || [];
    const datas = [cli.created_at, ...a.map(x => x.primeiro_envio_em)].filter(Boolean).sort();
    const ultimas = [...a.map(x => x.enviado_em), ...n.map(x => x.ultimo_contato)].filter(Boolean).sort();
    setD({
      empresa_id: cli.empresa_id, desde: datas[0], ultima: ultimas[ultimas.length - 1],
      materiais: a.length, visitas: n.filter(x => x.visita).length, propostas: n.filter(x => x.proposta).length, negocios: n.filter(x => x.recebido).length,
      naoServiu: a.filter(x => x.reacao === 'nao_serviu').map(x => x.imovel_codigo || x.titulo).filter(Boolean),
    });
  }
  useEffect(() => { carregar(); }, [clienteId]); // carregar só depende do cliente
  if (!d) return null;
  async function trocarEmpresa(v) {
    let id = v || null;
    if (v === '__nova') {
      const nome = (window.prompt('Nome da imobiliária') || '').trim(); if (nome.length < 2) return;
      const { data, error } = await supabase.from('crm_empresas').insert({ nome }).select('id').single();
      if (error) { alert(error.code === '23505' ? 'Essa imobiliária já está cadastrada: escolha na lista.' : 'Não consegui cadastrar: ' + error.message); return; }
      id = data.id;
    }
    const { error } = await supabase.from('clientes').update({ empresa_id: id }).eq('id', clienteId);
    if (error) { alert('Não consegui salvar: ' + error.message); return; }
    carregar();
  }
  const caixa = (rot, n) => (<div style={{ background: '#f9fafb', borderRadius: 7, padding: '6px 8px', flex: 1, minWidth: 70 }}><div style={{ fontSize: 11, color: '#6b7280' }}>{rot}</div><div style={{ fontSize: 17, fontWeight: 600 }}>{n}</div></div>);
  return (
    <div className="panel-field">
      <div className="panel-field-label">🤝 Ficha do corretor parceiro</div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, marginTop: 4 }}>
        <span style={{ color: '#6b7280' }}>Imobiliária:</span>
        {podeEditar ? (
          <select value={d.empresa_id || ''} onChange={e => trocarEmpresa(e.target.value)} style={{ fontSize: 12 }}>
            <option value="">Sem imobiliária</option>
            {empresas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
            <option value="__nova">+ Cadastrar imobiliária</option>
          </select>
        ) : <span>{(empresas.find(e => e.id === d.empresa_id) || {}).nome || 'Sem imobiliária'}</span>}
        <span style={{ color: '#6b7280' }}>· parceiro desde {quando(d.desde)}{d.ultima ? ' · falou por último em ' + quando(d.ultima) : ''}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>{caixa('Materiais', d.materiais)}{caixa('Visitas', d.visitas)}{caixa('Propostas', d.propostas)}{caixa('Negócios', d.negocios)}</div>
      {!!d.naoServiu.length && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>Disse que não serviu (não reoferecer): {d.naoServiu.join(', ')}</div>}
    </div>
  );
}

// corretor da outra ponta: o parceiro de fora na divisão da tratativa (vale para a visita e a proposta)
export function CorretorOutraPonta({ divisao }) {
  const fora = (Array.isArray(divisao) ? divisao : []).filter(d => d.tipo === 'externo');
  if (!fora.length) return null;
  return (
    <div className="panel-field">
      <div className="panel-field-label">🤝 Corretor da outra ponta</div>
      {fora.map((d, i) => (
        <div key={i} className="panel-field-value" style={{ fontSize: 13 }}>
          {d.nome}{d.imobiliaria ? ` (${d.imobiliaria})` : ''} · {d.pct}%{d.telefone ? ` · ${d.telefone}` : ''}
          {d.obs && <div style={{ fontSize: 12, color: '#6b7280' }}>Combinado: {d.obs}</div>}
        </div>
      ))}
    </div>
  );
}

// (fase 5) visitas da pessoa, num lugar só: as que a Central marca e acompanha e as marcadas aqui; dizer como foi marca como feita
// (013, Luis 19/12) visita em duas etapas: a IA só anota o pedido (com a sugestão de dia/hora da conversa); quem confirma e marca é uma pessoa
const SIT = { pedida: 'Pedido de visita', marcada: 'Marcada', enviada: 'Confirmação enviada', confirmada: 'Confirmada', aguardando_resposta: 'Perguntamos como foi', sem_resposta: 'Sem resposta', concluida: 'Respondeu', retornada: 'Já conversaram depois', encerrada: 'Encerrada', cancelada: 'Cancelada', feita: 'Feita', nao_compareceu: 'Não compareceu' };
const RESULTADOS = [['gostou', 'Gostou'], ['nao_gostou', 'Não gostou'], ['proposta', 'Fez proposta'], ['quer_voltar', 'Quer voltar']];
export function Visitas({ clienteId, negociacaoId, telefone, nome, podeEditar }) {
  const [lista, setLista] = useState([]);
  const [nova, setNova] = useState(null);
  const [conf, setConf] = useState({}); // data escolhida para confirmar cada pedido
  async function carregar() {
    if (!clienteId) return;
    const { data } = await supabase.from('crm_visitas').select('id, quando, imovel, lugar, status, resultado, comentario, atualizado_por, sugestao, pedida_por').eq('cliente_id', clienteId).order('quando', { ascending: false, nullsFirst: true }).limit(30);
    setLista(data || []);
  }
  useEffect(() => { carregar(); }, [clienteId]); // carregar só depende do cliente
  async function mudar(v, campos) {
    const { error } = await supabase.from('crm_visitas').update(campos).eq('id', v.id);
    if (error) { alert('Não consegui salvar: ' + error.message); return; }
    carregar();
  }
  async function marcar() {
    const d = new Date(nova.quando);
    if (!(d.getTime() > Date.now())) { alert('Escolha uma data futura.'); return; }
    const tel = String(telefone || '').replace(/\D/g, '');
    const { error } = await supabase.from('crm_visitas').insert({ cliente_id: clienteId, negociacao_id: negociacaoId || null, t8: tel.slice(-8), telefone: tel, nome: nome || null, quando: d.toISOString(), imovel: nova.imovel || null, confirmar_em: new Date(d.getTime() - 6 * 3600e3).toISOString() });
    if (error) { alert('Não consegui marcar: ' + error.message); return; }
    setNova(null); carregar();
  }
  const local = t => { const d = new Date(new Date(t).getTime() - 3 * 3600e3); return isNaN(d) ? '' : d.toISOString().slice(0, 16); };
  const escolhida = v => conf[v.id] !== undefined ? conf[v.id] : (v.quando ? local(v.quando) : '');
  async function confirmarPedido(v) {
    const d = new Date(escolhida(v) || '');
    if (!(d.getTime() > Date.now())) { alert('Escolha o dia e a hora da visita.'); return; }
    await mudar(v, { status: 'marcada', quando: d.toISOString(), confirmar_em: new Date(d.getTime() - 6 * 3600e3).toISOString() });
  }
  if (!clienteId || (!lista.length && !podeEditar)) return null;
  const qd = t => !t ? 'sem data' : new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="panel-field">
      <div className="panel-field-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>🚪 Visitas ({lista.length})</span>
        {podeEditar && !nova && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNova({ quando: '', imovel: '' })}>+ Marcar visita</button>}
      </div>
      {nova && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0' }}>
          <input type="datetime-local" value={nova.quando} onChange={e => setNova({ ...nova, quando: e.target.value })} />
          <input value={nova.imovel} onChange={e => setNova({ ...nova, imovel: e.target.value.slice(0, 120) })} placeholder="Código do imóvel ou endereço" style={{ minWidth: 180 }} />
          <button type="button" className="btn btn-sm" onClick={marcar}>Marcar</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNova(null)}>Cancelar</button>
          <div style={{ fontSize: 11, color: '#6b7280', width: '100%' }}>A confirmação sai pelo WhatsApp 6 horas antes, como as visitas marcadas na Central.</div>
        </div>
      )}
      {lista.map(v => (
        <div key={v.id} style={{ borderTop: '1px solid #f3f4f6', padding: '6px 0', fontSize: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span><b>{qd(v.quando)}</b>{v.imovel || v.lugar ? ' · ' + (v.imovel || v.lugar) : ''}</span>
            <span style={{ color: v.status === 'feita' ? '#047857' : v.status === 'cancelada' || v.status === 'nao_compareceu' ? '#b91c1c' : '#6b7280' }}>{SIT[v.status] || v.status}</span>
          </div>
          {v.status === 'pedida' && (
            <div style={{ marginTop: 4 }}>
              <div style={{ color: '#92400e' }}>{v.sugestao ? 'Sugestão: ' + v.sugestao : 'Sem dia sugerido'}{v.pedida_por ? ' · pedida pelo ' + v.pedida_por : ''}</div>
              {podeEditar && (
                <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input type="datetime-local" value={escolhida(v)} onChange={e => setConf({ ...conf, [v.id]: e.target.value })} />
                  <button type="button" className="btn btn-sm" onClick={() => confirmarPedido(v)}>Confirmar e marcar</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm('Cancelar este pedido de visita?') && mudar(v, { status: 'cancelada' })}>Cancelar</button>
                </div>
              )}
            </div>
          )}
          {podeEditar && !['cancelada', 'pedida'].includes(v.status) && (
            <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
              <select value={v.resultado || ''} onChange={e => mudar(v, { resultado: e.target.value || null })} style={{ fontSize: 12 }}>
                <option value="">Como foi?</option>
                {RESULTADOS.map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </select>
              {v.status !== 'feita' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => mudar(v, { status: 'nao_compareceu' })}>Não compareceu</button>}
              {v.quando && new Date(v.quando).getTime() > Date.now() && <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm('Cancelar esta visita?') && mudar(v, { status: 'cancelada' })}>Cancelar</button>}
            </div>
          )}
          {v.atualizado_por && <div style={{ color: '#9ca3af', fontSize: 11 }}>por {v.atualizado_por}</div>}
        </div>
      ))}
    </div>
  );
}
