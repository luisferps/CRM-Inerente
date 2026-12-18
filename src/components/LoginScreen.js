import { useState } from 'react';
import { supabase } from '../supabaseClient';
import RegisterScreen from './RegisterScreen';
import { garantirPerfilNoLogin } from '../lib/cadastroPerfil';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [showRegister, setShowRegister] = useState(false);

  if (showRegister) return <RegisterScreen onBack={() => setShowRegister(false)} />;

  async function handleLogin() {
    if (!email || !senha) return setErro('Preencha email e senha.');
    setLoading(true);
    setErro('');

    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) {
      setErro('Email ou senha incorretos.');
      setLoading(false);
      return;
    }

    // PASSO 1 da blindagem (R28): no primeiro login, garante o perfil pendente com os dados da conta, se ainda não existir.
    const { perfil, erro: perfErr } = await garantirPerfilNoLogin(supabase, authData.user);

    if (perfErr || !perfil) {
      await supabase.auth.signOut();
      setErro('Perfil não encontrado. Contate o gerente.');
      setLoading(false);
      return;
    }

    if (!perfil.aprovado) {
      await supabase.auth.signOut();
      setErro('Seu acesso ainda não foi aprovado pelo gerente.');
      setLoading(false);
      return;
    }

    setLoading(false);
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f6fa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: '40px 36px', width: '100%', maxWidth: 380, boxShadow: '0 4px 24px rgba(0,0,0,0.07)' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e' }}>CRM <span style={{ color: '#2563eb' }}>Imobiliário</span></div>
          <div style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>Faça login para continuar</div>
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 4 }}>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            placeholder="seu@email.com"
            style={{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13, fontFamily: 'Inter, sans-serif', outline: 'none', boxSizing: 'border-box' }} />
        </div>
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 4 }}>Senha</label>
          <input type="password" value={senha} onChange={e => setSenha(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
            placeholder="••••••••"
            style={{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 7, fontSize: 13, fontFamily: 'Inter, sans-serif', outline: 'none', boxSizing: 'border-box' }} />
        </div>
        {erro && (
          <div style={{ background: '#fee2e2', color: '#dc2626', borderRadius: 6, padding: '8px 12px', fontSize: 12, marginBottom: 14 }}>
            {erro}
          </div>
        )}
        <button onClick={handleLogin} disabled={loading}
          style={{ width: '100%', padding: '10px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 7, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
        <div style={{ textAlign: 'center', marginTop: 16, borderTop: '1px solid #f3f4f6', paddingTop: 16 }}>
          <span style={{ fontSize: 13, color: '#6b7280' }}>É corretor e não tem acesso? </span>
          <button onClick={() => setShowRegister(true)}
            style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Solicitar cadastro
          </button>
        </div>
      </div>
    </div>
  );
}
