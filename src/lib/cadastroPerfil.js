// Cadastro de corretor — PASSO 1 da blindagem do banco (R27/R28).
// Separa duas coisas: a CONTA de login (Auth) e o PERFIL na tabela perfis.
// A tela só diz "Cadastro enviado!" quando o perfil está COMPROVADO; se a conta foi criada mas o perfil
// ainda não pode ser comprovado (confirmação de e-mail pendente), diz isso com honestidade.
// Funciona igual ANTES e DEPOIS da migração 003a do Supabase, sem reabrir nada para quem não está logado.

export const RESULTADO = { ENVIADO: 'enviado', PENDENTE_EMAIL: 'pendente_email', ERRO: 'erro' };

export function dadosDoFormulario(form) {
  return { nome: form.nome, telefone: form.telefone, cpf: form.cpf, creci: form.creci, data_entrada: form.data_entrada || null };
}

// 23505 só conta como "conflito na CHAVE do próprio perfil" quando a restrição é identificada de forma estruturada/ancorada:
// - o campo estruturado `constraint` é exatamente 'perfis_pkey' (quando existir); ou
// - a mensagem é EXATAMENTE a do Postgres para perfis_pkey (do início ao fim) e, se houver `details`, ele COMEÇA por "Key (id)=".
// Nunca aceita "perfis_pkey" ou "Key (id)=" como pedaço no meio de outro texto (ex.: dentro do valor de outra coluna).
const MSG_PKEY = /^duplicate key value violates unique constraint "perfis_pkey"$/i;
const DETALHE_PKEY = /^\s*Key \(id\)=/;
export function conflitoNaChaveDoPerfil(err) {
  if (!err || err.code !== '23505') return false;
  if (typeof err.constraint === 'string' && err.constraint) return err.constraint === 'perfis_pkey';
  if (typeof err.message !== 'string' || !MSG_PKEY.test(err.message)) return false;
  if (typeof err.details === 'string' && err.details.trim() !== '' && !DETALHE_PKEY.test(err.details)) return false;
  return true;
}

async function lerProprioPerfil(supabase, id, colunas) {
  const { data, error } = await supabase.from('perfis').select(colunas).eq('id', id).maybeSingle();
  return { perfil: data || null, erro: error || null };
}

const erro = (mensagem) => ({ resultado: RESULTADO.ERRO, mensagem });

export async function concluirCadastro(supabase, form) {
  const dadosPerfil = dadosDoFormulario(form);
  const { data, error } = await supabase.auth.signUp({
    email: form.email,
    password: form.senha,
    options: { data: dadosPerfil },  // depois da 003a o banco cria o perfil pendente sozinho com estes dados
  });
  if (error) return erro('Erro: ' + error.message);
  const user = data && data.user;
  if (!user || !user.id) return erro('Erro: a conta não foi criada. Tente de novo.');
  const comSessao = !!(data && data.session);

  // Gravação do perfil pelo site (a mesma de sempre).
  const { error: perfErr } = await supabase.from('perfis').insert({
    id: user.id, ...dadosPerfil, email: form.email, role: 'corretor', aprovado: false,
  });
  const jaExiste = conflitoNaChaveDoPerfil(perfErr);

  if (comSessao) {
    // Logado: só aceita "sucesso" depois de LER o próprio perfil (permitido antes e depois da 003a: id = auth.uid()).
    if (perfErr && !jaExiste) return erro('Erro ao salvar perfil: ' + perfErr.message);
    const { perfil, erro: lerErr } = await lerProprioPerfil(supabase, user.id, 'id');
    if (lerErr) return erro('Erro ao conferir o perfil: ' + lerErr.message);
    if (!perfil) return erro('Erro ao salvar perfil: o perfil não foi encontrado depois do cadastro. Fale com o gerente.');
    return { resultado: RESULTADO.ENVIADO };
  }

  // Sem sessão (confirmação de e-mail pendente): não dá para ler nada, e não reabrimos leitura anônima.
  // "Cadastro enviado!" só com comprovação real: aqui, só quando o insert gravou sem erro.
  if (!perfErr) return { resultado: RESULTADO.ENVIADO };
  if (jaExiste) return { resultado: RESULTADO.PENDENTE_EMAIL };  // conflito na chave do perfil: sem leitura, a confirmação fica para o 1º login
  if (perfErr.code === '42501') {
    // Recusa esperada depois da 003a (o banco já criou o perfil pendente com os dados da conta), mas que não dá para
    // distinguir de uma falha de permissão de outra origem. Por isso NÃO dizemos "Cadastro enviado!":
    // o primeiro login, depois de confirmar o e-mail, garante o perfil (garantirPerfilNoLogin).
    return { resultado: RESULTADO.PENDENTE_EMAIL };
  }
  return erro('Erro ao salvar perfil: ' + perfErr.message);
}

// Primeiro login (já com sessão): garante o perfil pendente a partir dos dados da conta, se ainda não existir.
// Usa só a gravação do próprio perfil por quem está logado — nada é reaberto para quem não está logado.
export async function garantirPerfilNoLogin(supabase, user) {
  const lido = await lerProprioPerfil(supabase, user.id, 'aprovado, role');
  if (lido.erro) return { perfil: null, recuperado: false, erro: lido.erro };
  if (lido.perfil) return { perfil: lido.perfil, recuperado: false, erro: null };
  const m = user.user_metadata || {};
  const { error } = await supabase.from('perfis').insert({
    id: user.id, nome: m.nome || user.email, email: user.email,
    telefone: m.telefone || null, cpf: m.cpf || null, creci: m.creci || null, data_entrada: m.data_entrada || null,
    role: 'corretor', aprovado: false,
  });
  if (error && !conflitoNaChaveDoPerfil(error)) return { perfil: null, recuperado: false, erro: error };
  const deNovo = await lerProprioPerfil(supabase, user.id, 'aprovado, role');
  if (deNovo.erro || !deNovo.perfil) return { perfil: null, recuperado: false, erro: deNovo.erro || { message: 'perfil não encontrado' } };
  return { perfil: deNovo.perfil, recuperado: true, erro: null };
}
