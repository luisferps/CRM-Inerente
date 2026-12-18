import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { ETAPAS_FUNIL_COMPLETO, ETAPAS_LABEL, ETAPAS_CAPTACAO, ETAPAS_CAPTACAO_LABEL, ehCaptacao } from '../constants';
import { ImoveisApresentados, MarcaContato, FichaCorretor, CorretorOutraPonta, Visitas } from './ParceriaCorretor';

function Field({ label, value }) {
  if (!value) return null;
  return (
    <div className="panel-field">
      <div className="panel-field-label">{label}</div>
      <div className="panel-field-value">{value}</div>
    </div>
  );
}

function whatsappLink(phone) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith('55') ? digits : '55' + digits}`;
}

function getEtapaLabel(neg) {
  for (let i = ETAPAS_FUNIL_COMPLETO.length - 1; i >= 0; i--) {
    if (neg[ETAPAS_FUNIL_COMPLETO[i]]) return ETAPAS_LABEL[ETAPAS_FUNIL_COMPLETO[i]];
  }
  return '—';
}

// (Item 2 do CRM, 18/12/2026) outros telefones do cliente: todos valem para o sistema reconhecer a pessoa
function OutrosTelefones({ clienteId, podeEditar }) {
  const [lista, setLista] = useState([]);
  const [novo, setNovo] = useState('');
  const [rotulo, setRotulo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  async function carregar() {
    if (!clienteId) return;
    const { data, error } = await supabase.from('cliente_telefones').select('id, telefone, rotulo').eq('cliente_id', clienteId).order('id');
    if (!error) setLista(data || []);
  }
  useEffect(() => { carregar(); }, [clienteId]);
  async function adicionar() {
    const d = novo.replace(/\D/g, '');
    if (d.length < 10) { setErro('Coloque o número com DDD.'); return; }
    setSalvando(true); setErro('');
    const { error } = await supabase.from('cliente_telefones').insert({ cliente_id: clienteId, telefone: d, rotulo: rotulo.trim() || null });
    setSalvando(false);
    if (error) { setErro(error.code === '23505' ? 'Esse número já está no cadastro de outra pessoa. Se for a mesma pessoa, junte os cadastros no painel.' : 'Não consegui salvar: ' + error.message); return; }
    setNovo(''); setRotulo(''); carregar();
  }
  async function tirar(id) {
    const { error } = await supabase.from('cliente_telefones').delete().eq('id', id);
    if (error) { setErro('Não consegui tirar: ' + error.message); return; }
    carregar();
  }
  if (!clienteId) return null;
  if (!lista.length && !podeEditar) return null;
  return (
    <div className="panel-field">
      <div className="panel-field-label">📞 Outros telefones</div>
      {lista.map(t => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
          <span className="panel-field-value">{t.telefone}{t.rotulo ? ` · ${t.rotulo}` : ''}</span>
          <a href={whatsappLink(t.telefone)} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#25d366', color: '#fff', borderRadius: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>💬 WA</a>
          {podeEditar && <button className="btn btn-ghost btn-sm" onClick={() => tirar(t.id)}>Tirar</button>}
        </div>
      ))}
      {podeEditar && (
        <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
          <input value={novo} onChange={e => setNovo(e.target.value.replace(/[^\d()+\s-]/g, '').slice(0, 20))} placeholder="62999999999" inputMode="numeric" style={{ width: 130 }} />
          <input value={rotulo} onChange={e => setRotulo(e.target.value.slice(0, 30))} placeholder="trabalho, esposa…" style={{ width: 120 }} />
          <button className="btn btn-sm" disabled={salvando} onClick={adicionar}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
        </div>
      )}
      {erro && <div style={{ color: '#b91c1c', fontSize: 12, marginTop: 4 }}>{erro}</div>}
    </div>
  );
}

// (Item 3 do CRM, 18/12/2026) etapa atual, há quantos dias, prazo e a linha do tempo das etapas
const NOME_ETAPA = { 'sem etapa': 'Sem etapa', tratativa: 'Tratativa', pesquisa: 'Pesquisa', agendamento: 'Agendamento', visita: 'Visita', proposta: 'Proposta', contrato: 'Contrato', financiamento: 'Financiamento', recebimento: 'Recebimento', recebido: 'Recebido', finalizada: 'Perdida', adiada: 'Adiada' };
function EtapaHistorico({ negociacaoId }) {
  const [atual, setAtual] = useState(null);
  const [movs, setMovs] = useState([]);
  useEffect(() => {
    if (!negociacaoId) return;
    supabase.from('negociacoes_etapa').select('situacao, dias_na_situacao, dias_uteis_na_situacao, dias_uteis_parado, prazo_dias_uteis, vencido, aproximada').eq('negociacao_id', negociacaoId).maybeSingle()
      .then(({ data }) => setAtual(data || null));
    supabase.from('negociacao_etapas_mov').select('id, de, para, mudou, autor, origem, atualizado_em, nulo, aproximada').eq('negociacao_id', negociacaoId).order('atualizado_em', { ascending: false }).limit(20)
      .then(({ data }) => setMovs((data || []).filter(m => !m.nulo || (m.mudou && m.mudou.segurado))));
  }, [negociacaoId]);
  if (!negociacaoId || (!atual && !movs.length)) return null;
  const nome = s => NOME_ETAPA[s] || s || '—';
  const quando = t => new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="panel-field">
      <div className="panel-field-label">📊 Etapa</div>
      {atual && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 2 }}>
          <span className="panel-field-value" style={{ fontWeight: 600 }}>{nome(atual.situacao)}</span>
          <span style={{ fontSize: 12, color: '#6b7280' }}>há {atual.dias_na_situacao} dia{atual.dias_na_situacao === 1 ? '' : 's'} ({atual.dias_uteis_na_situacao} útei{atual.dias_uteis_na_situacao === 1 ? 'l' : 's'}){atual.aproximada ? ' · data aproximada' : ''}</span>
          {atual.prazo_dias_uteis && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 6, background: atual.vencido ? '#fee2e2' : '#ecfdf5', color: atual.vencido ? '#b91c1c' : '#047857' }}>{atual.vencido ? `sem contato há ${atual.dias_uteis_parado} dias úteis · prazo de ${atual.prazo_dias_uteis} vencido` : `prazo de ${atual.prazo_dias_uteis} dias úteis`}</span>}
        </div>
      )}
      {!!movs.length && (
        <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.6 }}>
          {movs.map(m => (
            <div key={m.id} style={{ borderTop: '1px solid #f3f4f6', padding: '3px 0', color: m.aproximada || m.nulo ? '#9ca3af' : '#374151' }}>
              {m.aproximada ? `${new Date(m.atualizado_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · ${nome(m.para)} (data aproximada)`
                : m.mudou && m.mudou.segurado ? `${quando(m.atualizado_em)} · ${m.autor} tentou desmarcar ${Object.keys(m.mudou.segurado).map(nome).join(', ')}: segurado`
                : `${quando(m.atualizado_em)} · ${m.de ? nome(m.de) + ' → ' : ''}${nome(m.para)} · ${m.autor || 'sistema'}${m.origem && m.origem !== 'tela' ? ' · ' + m.origem : ''}${m.mudou && m.mudou.motivo ? ' · ' + m.mudou.motivo : ''}`}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// (Item 4 do CRM, 18/12/2026) saída do funil: perdido (motivo da lista) ou adiado (data de voltar)
const brData = d => { const [a, m, dd] = String(d || '').slice(0, 10).split('-'); return dd ? `${dd}/${m}/${a}` : ''; };
function SaidaFunil({ neg }) {
  const [motivo, setMotivo] = useState('');
  useEffect(() => {
    if (!neg || neg.ativo !== 'N' || !neg.motivo_codigo) { setMotivo(''); return; }
    supabase.from('crm_motivos_perda').select('nome').eq('codigo', neg.motivo_codigo).maybeSingle().then(({ data }) => setMotivo(data ? data.nome : ''));
  }, [neg]);
  if (!neg || neg.ativo !== 'N') return null;
  const adiado = neg.saida === 'adiado';
  return (
    <div className="panel-field">
      <div className="panel-field-label">{adiado ? '⏸️ Fora do funil' : '❌ Fora do funil'}</div>
      <div style={{ marginTop: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: adiado ? '#dbeafe' : '#fee2e2', color: adiado ? '#1e40af' : '#991b1b' }}>
          {adiado ? `Adiado até ${brData(neg.adiado_ate)}` : `Perdido · ${motivo || neg.motivo_desistencia || 'sem motivo da lista'}`}
        </span>
        {neg.saida_em && <span style={{ fontSize: 11, color: '#6b7280', marginLeft: 6 }}>desde {new Date(neg.saida_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span>}
      </div>
      {neg.saida_evidencia && <div style={{ fontSize: 12, color: '#374151', marginTop: 4 }}>"{neg.saida_evidencia}"</div>}
      {adiado && <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>Na data volta sozinho para o funil; se o cliente escrever antes, volta na hora. Continua recebendo imóvel do casamento.</div>}
      {!adiado && motivo && neg.motivo_desistencia && neg.motivo_desistencia !== motivo && <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>Anotado: {neg.motivo_desistencia}</div>}
    </div>
  );
}

// "Não contatar": marca na pessoa, pelo telefone; vale para todos os agentes (lista de ignorados + "pediu para parar")
const BACKEND_NC = 'https://agentes-de-whatsapp-production.up.railway.app';
function NaoContatar({ telefone, nome, podeEditar }) {
  const [st, setSt] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const tel = String(telefone || '').replace(/\D/g, '');
  const chamar = async (opt) => {
    const { data } = await supabase.auth.getSession();
    const token = data && data.session ? data.session.access_token : '';
    const r = await fetch(BACKEND_NC + '/agentes-ia/api/nao-contatar' + (opt ? '' : '?tel=' + tel), { method: opt ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: opt ? JSON.stringify(opt) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || ('erro ' + r.status));
    return j;
  };
  useEffect(() => {
    let vivo = true;
    if (tel.length < 10) { setSt(null); return; }
    chamar().then(j => { if (vivo) setSt(j); }).catch(() => { if (vivo) setSt({ erro: true }); });
    return () => { vivo = false; };
  }, [tel]); // chamar é recriada a cada render; só o telefone importa
  if (!st || st.erro || tel.length < 10) return null;
  async function trocar(marcar) {
    let motivo = '';
    if (marcar) { motivo = window.prompt('Por que não contatar? (fica anotado)', 'pediu para não receber mensagens') || ''; if (!motivo) return; }
    else if (!window.confirm('Voltar a contatar? Os agentes voltam a poder mandar mensagem para este número.')) return;
    setOcupado(true);
    try { await chamar({ telefone: tel, nome, marcar, motivo }); setSt(await chamar()); }
    catch (e) { alert('Não deu: ' + e.message); }
    setOcupado(false);
  }
  return (
    <div className="panel-field" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      {st.nao_contatar
        ? <span><span style={{ fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>🚫 Não contatar</span> <span style={{ fontSize: 11, color: '#6b7280' }}>{st.motivo || ''}{st.quem ? ' · ' + st.quem : ''}</span></span>
        : <span style={{ fontSize: 12, color: '#6b7280' }}>Pode receber mensagens</span>}
      {podeEditar && <button className="btn btn-ghost" disabled={ocupado} style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => trocar(!st.nao_contatar)}>{st.nao_contatar ? 'Voltar a contatar' : '🚫 Não contatar'}</button>}
    </div>
  );
}

export default function DetailPanel({ cliente, onEdit, onDelete, onToggleFunil, onClose, onNovaNegociacao, podeEditar }) {
  const [historico, setHistorico] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);
  const [transferModal, setTransferModal] = useState(false);
  const [corretores, setCorretores] = useState([]);
  const [novoCorretor, setNovoCorretor] = useState('');
  const [transferindo, setTransferindo] = useState(false);

  useEffect(() => {
    if (!cliente?.cliente_real_id) return;
    setLoadingHist(true);
    supabase.from('negociacoes').select('*').eq('cliente_id', cliente.cliente_real_id).neq('id', cliente.negociacao_id).order('created_at', { ascending: false })
      .then(({ data }) => { setHistorico(data || []); setLoadingHist(false); });
  }, [cliente?.cliente_real_id, cliente?.negociacao_id]);

  useEffect(() => {
    if (!transferModal) return;
    supabase.from('perfis_equipe').select('id, nome, role, is_gerente, is_corretor').eq('aprovado', true).order('nome')
      .then(({ data }) => setCorretores((data || []).filter(p => p.is_gerente || p.is_corretor)));
  }, [transferModal]);

  async function handleTransferir() {
    if (!novoCorretor) return;
    const c = corretores.find(x => x.id === novoCorretor);
    if (!c) return;
    setTransferindo(true);
    const { error } = await supabase.from('negociacoes').update({ corretor_id: c.id, corretor: c.nome }).eq('id', cliente.negociacao_id);
    if (error) alert('Erro: ' + error.message);
    else { setTransferModal(false); setNovoCorretor(''); window.location.reload(); }
    setTransferindo(false);
  }

  if (!cliente) return null;

  const waLink = whatsappLink(cliente.telefone);
  const template = `Olá ${cliente.nome}, aqui é ${cliente.corretor || 'nosso corretor'}. Tudo bem? Caso tenha interesse em mais informações ou até mesmo agendar uma visita, me coloco à disposição.`;

  return (
    <div className="detail-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <div className="panel-name">{cliente.nome}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <span className={`badge ${cliente.ativo === 'S' ? 'badge-active' : 'badge-inactive'}`}>{cliente.ativo === 'S' ? 'Ativo' : 'Inativo'}</span>
            {cliente.modalidade && <span className="badge badge-blue">{cliente.modalidade}</span>}
            {cliente.is_corretor && <span className="badge badge-orange">Corretor</span>}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose}>✕</button>
      </div>

      {cliente.telefone && (
        <div className="panel-field">
          <div className="panel-field-label">📞 Telefone</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            <span className="panel-field-value">{cliente.telefone}</span>
            {waLink && <a href={waLink} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#25d366', color: '#fff', borderRadius: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>💬 WA</a>}
            {waLink && <a href={`${waLink}?text=${encodeURIComponent(template)}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#128c7e', color: '#fff', borderRadius: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>📝 Template</a>}
          </div>
        </div>
      )}
      {cliente.telefone2 && (
        <div className="panel-field">
          <div className="panel-field-label">📞 Telefone 2</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <span className="panel-field-value">{cliente.telefone2}</span>
            <a href={`https://wa.me/55${cliente.telefone2.replace(/\D/g,'')}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#25d366', color: '#fff', borderRadius: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>💬 WA</a>
          </div>
        </div>
      )}

      <OutrosTelefones clienteId={cliente.cliente_real_id} podeEditar={podeEditar} />
      <NaoContatar telefone={cliente.telefone} nome={cliente.nome} podeEditar={podeEditar} />
      <MarcaContato clienteId={cliente.cliente_real_id} podeEditar={podeEditar} />
      <FichaCorretor clienteId={cliente.cliente_real_id} podeEditar={podeEditar} />
      <EtapaHistorico negociacaoId={cliente.negociacao_id} />
      <CorretorOutraPonta divisao={cliente.tratativa_divisao} />
      <ImoveisApresentados clienteId={cliente.cliente_real_id} podeEditar={podeEditar} />
      <Visitas clienteId={cliente.cliente_real_id} negociacaoId={cliente.negociacao_id} telefone={cliente.telefone} nome={cliente.nome} podeEditar={podeEditar} />

      <Field label="📧 Email" value={cliente.email} />
      <Field label="📅 Entrada" value={cliente.entrada} />
      <Field label="🏢 Aquisição" value={cliente.origem} />
      <Field label="📌 Origem da Tratativa" value={cliente.origem_tratativa} />
      <Field label="👤 Corretor" value={cliente.corretor} />
      {cliente.corretor_original && cliente.corretor_original !== cliente.corretor && (
        <Field label="👤 Corretor Original" value={cliente.corretor_original} />
      )}
      <Field label="🏗️ Imóvel" value={cliente.imovel} />
      <Field label="💰 Valor" value={cliente.valor ? `R$ ${Number(cliente.valor).toLocaleString('pt-BR')}` : null} />
      <Field label="📍 Localização" value={cliente.localizacao} />
      <Field label="🔒 Observações Internas" value={cliente.detalhes} />
      {cliente.detalhes_externos && (
        <div className="panel-field">
          <div className="panel-field-label">🌐 Observações Externas</div>
          <div style={{ marginTop: 4, padding: '8px 10px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
            {cliente.detalhes_externos}
          </div>
        </div>
      )}
      <Field label="🎯 Próxima Ação" value={cliente.proxima_acao} />
      <Field label="📆 Último Contato" value={cliente.ultimo_contato} />
      <Field label="📆 Próx. Contato" value={cliente.prox_contato} />
      {cliente.ativo === 'N' && !cliente.saida && <Field label="❌ Motivo Desistência" value={cliente.motivo_desistencia} />}
      <SaidaFunil neg={cliente} />

      {(() => { const cap = ehCaptacao(cliente.modalidade); const etapas = cap ? ETAPAS_CAPTACAO : ETAPAS_FUNIL_COMPLETO; const rot = cap ? ETAPAS_CAPTACAO_LABEL : ETAPAS_LABEL; return (
        <div className="panel-section">
          <div className="panel-section-title">{cap ? 'Funil de captação' : 'Funil'}</div>
          {etapas.map(e => (
            <div key={e} className={`funil-step ${cliente[e] ? 'done' : ''}`}
              onClick={() => podeEditar && onToggleFunil(cliente.id, e, !cliente[e])}
              style={{ cursor: podeEditar ? 'pointer' : 'default' }}>
              <div className="funil-check">{cliente[e] && <span style={{ fontSize: 10, color: '#fff', fontWeight: 700 }}>✓</span>}</div>
              <span>{rot[e]}</span>
            </div>
          ))}
        </div>
      ); })()}

      <div className="panel-section">
        <div className="panel-section-title">Histórico de Tratativas {historico.length > 0 && `(${historico.length})`}</div>
        {loadingHist ? <div style={{ fontSize: 12, color: '#9ca3af' }}>Carregando...</div>
          : historico.length === 0 ? <div style={{ fontSize: 12, color: '#9ca3af' }}>Nenhuma tratativa anterior.</div>
          : historico.map(neg => (
            <div key={neg.id} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 7, padding: '10px 12px', marginBottom: 8, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: '#374151' }}>{neg.modalidade || '—'} · {neg.imovel || '—'}</span>
                <span className={`badge ${neg.ativo === 'S' ? 'badge-green' : 'badge-gray'}`} style={{ fontSize: 10 }}>{neg.ativo === 'S' ? 'Ativo' : neg.saida === 'adiado' ? 'Adiado até ' + brData(neg.adiado_ate) : neg.saida === 'perdido' ? 'Perdido' : 'Finalizado'}</span>
              </div>
              <div style={{ color: '#6b7280', marginBottom: 2 }}>{neg.localizacao || '—'}</div>
              <div style={{ color: '#9ca3af' }}>Etapa: {getEtapaLabel(neg)}</div>
              <div style={{ color: '#6b7280', marginTop: 2 }}>Corretor: {neg.corretor || '—'}</div>
              {neg.corretor_original && neg.corretor_original !== neg.corretor && <div style={{ color: '#9ca3af', fontSize: 11 }}>Original: {neg.corretor_original}</div>}
              {neg.valor && <div style={{ color: '#059669', fontWeight: 600, marginTop: 2 }}>R$ {Number(neg.valor).toLocaleString('pt-BR')}</div>}
              {neg.motivo_desistencia && <div style={{ color: '#dc2626', fontSize: 11, marginTop: 2 }}>Motivo: {neg.motivo_desistencia}</div>}
            </div>
          ))
        }
      </div>

      {podeEditar && (
        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => onEdit(cliente)}>Editar</button>
          {onNovaNegociacao && (
            <button onClick={() => onNovaNegociacao(cliente.cliente_real_id)}
              style={{ flex: 1, padding: '8px', borderRadius: 7, border: '1px solid #2563eb', background: '#eff6ff', color: '#2563eb', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              + Tratativa
            </button>
          )}
          {!cliente.recebido && (
            <button onClick={() => {
              if (window.confirm(`Marcar "${cliente.nome}" como Recebido e finalizar a tratativa?`)) {
                onToggleFunil(cliente.id, { recebido: true, ativo: 'N' });
              }
            }}
              style={{ flex: 1, padding: '8px', borderRadius: 7, border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#059669', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              ✓ Recebido
            </button>
          )}
          <button onClick={() => setTransferModal(true)}
            style={{ flex: 1, padding: '8px', borderRadius: 7, border: '1px solid #f59e0b', background: '#fffbeb', color: '#b45309', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            🔁 Transferir
          </button>
          <button className="btn btn-danger btn-icon" onClick={() => onDelete(cliente.id)}>🗑</button>
        </div>
      )}

      {transferModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 24, maxWidth: 380, width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>🔁 Transferir Tratativa</div>
            <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>
              Cliente: <strong>{cliente.nome}</strong><br />
              Corretor atual: <strong>{cliente.corretor || '—'}</strong>
              {cliente.corretor_original && cliente.corretor_original !== cliente.corretor && <><br />Original: <strong>{cliente.corretor_original}</strong></>}
            </div>
            <label style={{ fontSize: 12, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Novo Corretor</label>
            <select value={novoCorretor} onChange={e => setNovoCorretor(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13, marginBottom: 16 }}>
              <option value="">Selecionar...</option>
              {corretores.map(c => <option key={c.id} value={c.id}>{c.nome} {c.is_gerente ? '(Gerente)' : ''}</option>)}
            </select>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => { setTransferModal(false); setNovoCorretor(''); }}
                style={{ padding: '8px 16px', borderRadius: 7, border: '1px solid #d1d5db', background: '#fff', color: '#6b7280', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={handleTransferir} disabled={!novoCorretor || transferindo}
                style={{ padding: '8px 16px', borderRadius: 7, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer', opacity: !novoCorretor ? 0.6 : 1 }}>
                {transferindo ? 'Transferindo...' : 'Transferir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
