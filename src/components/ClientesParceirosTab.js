import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';

// (Luis 23/12/2026 08h06–08h14 e 11h21, PEND-123) a "quarentena": clientes de corretores parceiros. O corretor pediu imóvel no grupo,
// recebeu material nosso e contou mais do perfil do cliente dele. Fica aqui, separado: sem funil, sem acompanhamento nosso (quem acompanha
// é o parceiro). Vale 10 dias sem conversa; visita ou proposta leva pro CRM principal; "comprou/desistiu" encerra. Só pra ver:
// quem grava é o servidor; o casamento com imóvel novo é no módulo Casamento.
const CASAMENTO = 'https://agentes-de-whatsapp-production.up.railway.app/casamento';
const SITUACAO = { ativo: 'Ativo', encerrado: 'Encerrado', foi_pro_crm: 'Foi pro CRM', esfriou: 'Esfriou (10 dias sem conversa)' };
const DIAS = 10;

function fmtData(v) {
  if (!v) return '—';
  try { return new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return '—'; }
}
function fmtTel(t) {
  const d = String(t || '').replace(/\D/g, '').replace(/^55/, '');
  if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return t || '';
}
function diasRestantes(v) { const d = DIAS - Math.floor((Date.now() - new Date(v).getTime()) / 86400e3); return d > 0 ? d : 0; }

export default function ClientesParceirosTab() {
  const [itens, setItens] = useState([]);
  const [verTodos, setVerTodos] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (todos) => {
    setCarregando(true); setErro('');
    let consulta = supabase.from('crm_clientes_parceiros').select('*').order('atualizado_em', { ascending: false }).limit(300);
    if (!todos) consulta = consulta.eq('situacao', 'ativo');
    const { data, error } = await consulta;
    if (error) setErro(error.message); else setItens(data || []);
    setCarregando(false);
  }, []);

  useEffect(() => { carregar(verTodos); }, [carregar, verTodos]);

  return (
    <div style={{ padding: '4px 2px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>🤝 Clientes de parceiros</h2>
        <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type='checkbox' checked={verTodos} onChange={e => setVerTodos(e.target.checked)} /> Mostrar os que já saíram
        </label>
        <a href={CASAMENTO} target='_blank' rel='noreferrer' style={{ fontSize: 13 }}>Casar com imóvel no Casamento</a>
        <span style={{ fontSize: 12, color: '#6b7280' }}>Clientes de corretores parceiros que contaram mais do perfil depois do nosso material. Sem funil; quem acompanha é o parceiro.</span>
      </div>
      {erro && <div style={{ color: '#dc2626', marginBottom: 10 }}>⚠️ {erro}</div>}
      {carregando ? <div style={{ color: '#9ca3af' }}>Carregando...</div> : !itens.length ? <div style={{ color: '#9ca3af' }}>Nenhum cliente de parceiro {verTodos ? 'registrado' : 'ativo'}.</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {itens.map(x => (
            <div key={x.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 12px', background: '#fff' }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
                <strong style={{ fontSize: 14 }}>{x.corretor_nome || 'Corretor'}</strong>
                <a href={'https://wa.me/' + String(x.corretor_tel || '').replace(/\D/g, '')} target='_blank' rel='noreferrer' style={{ color: '#25D366', fontSize: 13 }}>{fmtTel(x.corretor_tel)}</a>
                {(x.itens || []).map(i => <span key={i} style={{ fontSize: 11.5, background: '#f3f4f6', borderRadius: 6, padding: '1px 7px', color: '#4b5563' }}>{i}</span>)}
                <span style={{ fontSize: 12, color: '#6b7280', marginLeft: 'auto' }}>
                  {SITUACAO[x.situacao] || x.situacao}{x.situacao === 'ativo' ? ' · mais ' + diasRestantes(x.atualizado_em) + ' dia(s)' : ''} · {fmtData(x.atualizado_em)}
                </span>
              </div>
              {x.pedido && <div style={{ fontSize: 13, color: '#374151', marginTop: 6, whiteSpace: 'pre-wrap' }}><span style={{ color: '#6b7280' }}>Pedido no grupo: </span>{x.pedido}</div>}
              {x.perfil && <div style={{ fontSize: 13, color: '#111827', marginTop: 6, whiteSpace: 'pre-wrap' }}><span style={{ color: '#6b7280' }}>O que ele contou do cliente: </span>{x.perfil}</div>}
              {x.motivo && x.situacao !== 'ativo' && <div style={{ fontSize: 12, color: '#6b7280', marginTop: 6 }}>Motivo: {x.motivo}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
