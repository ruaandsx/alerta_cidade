import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  apiRequest,
  limparPerfilLocal,
  limparToken,
  obterToken,
  salvarToken,
} from './api';
import { removerDispositivo } from './notificacoes';

export type UsuarioLogado = {
  id: number;
  nome: string;
  email: string;
  role: string;
  /** Obriga a troca de senha antes de usar as demais rotas. */
  precisaTrocarSenha?: boolean;
  // Dados completos vêm de /auth/me em memória; não ficam salvos no aparelho.
  telefone?: string | null;
  dataNascimento?: string | null;
  genero?: string | null;
  bairro?: { id: number; nome: string } | null;
  naoMorador?: boolean;
  cadastroCompleto?: boolean;
  cpfMascarado?: string | null;
  cidade?: string | null;
  emailVerificado?: boolean;
  receberEmailAvisos?: boolean;
  dataCriacao?: string;
  token?: string;
};

export type CadastroDados = {
  nome: string;
  email: string;
  /** Somente dígitos; o backend valida, cifra e indexa por hash. */
  cpf: string;
  /** Somente dígitos. */
  celular: string;
  /** AAAA-MM-DD. */
  dataNascimento: string;
  genero: string;
  bairroId?: number | null;
  naoMorador: boolean;
  senha: string;
  confirmacaoSenha: string;
  aceitouTermos: boolean;
  aceitouPrivacidade: boolean;
  cidade?: string;
};

export type CompletarCadastroDados = Omit<
  CadastroDados,
  'nome' | 'email' | 'senha' | 'confirmacaoSenha' | 'cidade'
>;

export type RespostaLogin = {
  token: string;
  tipo?: string;
  id: number;
  nome: string;
  email: string;
  role: string;
  precisaTrocarSenha?: boolean;
};

function normalizarRespostaAuth(data: any, tokenRecebido?: string): UsuarioLogado {
  const token = tokenRecebido || data?.token;
  const base = data?.usuario ? data.usuario : data;

  return {
    id: base?.id,
    nome: base?.nome || 'Usuário',
    email: base?.email || '',
    role: base?.role || 'USER',
    precisaTrocarSenha: !!base?.precisaTrocarSenha,
    telefone: base?.telefone ?? null,
    dataNascimento: base?.dataNascimento ?? null,
    genero: base?.genero ?? null,
    bairro: base?.bairro ?? null,
    naoMorador: !!base?.naoMorador,
    cadastroCompleto: !!base?.cadastroCompleto,
    cpfMascarado: base?.cpfMascarado ?? null,
    cidade: base?.cidade ?? null,
    emailVerificado: !!base?.emailVerificado,
    receberEmailAvisos: base?.receberEmailAvisos ?? true,
    dataCriacao: base?.dataCriacao,
    token,
  };
}

/** Só o necessário para abrir o app e rotear; o resto vem do backend. */
function perfilMinimo(usuario: UsuarioLogado): UsuarioLogado {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    role: usuario.role,
    precisaTrocarSenha: !!usuario.precisaTrocarSenha,
  };
}

async function salvarPerfil(usuario: UsuarioLogado): Promise<void> {
  await AsyncStorage.setItem('usuario', JSON.stringify(perfilMinimo(usuario)));
}

async function salvarSessao(data: any, tokenRecebido?: string): Promise<UsuarioLogado> {
  const usuario = normalizarRespostaAuth(data, tokenRecebido);
  const token = usuario.token;

  if (!token) {
    throw new Error('Token não recebido pelo backend.');
  }

  await salvarToken(token);
  await salvarPerfil(usuario);

  return usuario;
}

export async function cadastrar(dados: CadastroDados): Promise<UsuarioLogado> {
  const data = await apiRequest<RespostaLogin>('/auth/cadastro', {
    method: 'POST',
    auth: false,
    body: dados,
  });

  return await salvarSessao(data);
}

/** Completa o CPF de uma conta criada antes da exigência do documento. */
export async function completarCadastro(
  dados: CompletarCadastroDados,
): Promise<UsuarioLogado> {
  const data = await apiRequest<any>('/auth/me/completar', {
    method: 'PUT',
    body: dados,
  });

  const token = (await obterToken()) || undefined;
  const usuario = normalizarRespostaAuth(data, token);

  await salvarPerfil(usuario);
  return usuario;
}

export async function login(email: string, senha: string): Promise<UsuarioLogado> {
  const data = await apiRequest<RespostaLogin>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, senha },
  });

  return await salvarSessao(data);
}

export async function getUsuarioLogado(): Promise<UsuarioLogado | null> {
  try {
    const raw = await AsyncStorage.getItem('usuario');
    if (!raw) return null;

    const dados = JSON.parse(raw);

    // Versões antigas guardavam o perfil completo e o token junto. Limpa a
    // cópia antiga e mantém apenas o mínimo.
    const perfil = perfilMinimo({
      id: dados?.id,
      nome: dados?.nome || 'Usuário',
      email: dados?.email || '',
      role: dados?.role || 'USER',
      precisaTrocarSenha: !!dados?.precisaTrocarSenha,
    });

    await AsyncStorage.setItem('usuario', JSON.stringify(perfil));
    return perfil;
  } catch {
    return null;
  }
}

export async function carregarUsuarioDoBackend(): Promise<UsuarioLogado> {
  const data = await apiRequest<any>('/auth/me');
  const token = (await obterToken()) || undefined;

  const usuario = normalizarRespostaAuth(data, token);
  await salvarPerfil(usuario);

  return usuario;
}

export async function atualizarUsuarioLogado(dados: {
  nome: string;
  telefone?: string;
  /** AAAA-MM-DD. */
  dataNascimento?: string | null;
  cidade?: string;
  receberEmailAvisos?: boolean;
}): Promise<UsuarioLogado> {
  const data = await apiRequest<any>('/auth/me', {
    method: 'PUT',
    body: dados,
  });

  const token = (await obterToken()) || undefined;
  const usuario = normalizarRespostaAuth(data, token);

  await salvarPerfil(usuario);

  return usuario;
}

export async function alterarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
  await apiRequest('/auth/me/senha', {
    method: 'PUT',
    body: { senhaAtual, novaSenha },
  });

  const atual = await getUsuarioLogado();
  if (atual) {
    await salvarPerfil({ ...atual, precisaTrocarSenha: false });
  }
}

/**
 * Exclusão da própria conta (LGPD). O backend anonimiza a linha e desativa o
 * acesso; o histórico das solicitações permanece sem dados pessoais.
 */
export async function excluirMinhaConta(senha: string): Promise<void> {
  await apiRequest('/auth/me', { method: 'DELETE', body: { senha } });
  await logout();
}

/** Pedido de recuperação. A resposta é sempre neutra, exista ou não a conta. */
export async function solicitarRecuperacaoSenha(email: string): Promise<string> {
  const data = await apiRequest<{ mensagem: string }>('/auth/senha/esqueci', {
    method: 'POST',
    auth: false,
    body: { email: email.trim().toLowerCase() },
  });

  return data?.mensagem || 'Se houver conta com esse e-mail, enviamos um link.';
}

/** Redefinição aberta pelo link do e-mail. */
export async function redefinirSenhaComToken(token: string, novaSenha: string): Promise<string> {
  const data = await apiRequest<{ mensagem: string }>('/auth/senha/redefinir', {
    method: 'POST',
    auth: false,
    body: { token, novaSenha },
  });

  return data?.mensagem || 'Senha alterada. Entre com a nova senha.';
}

/** Confirmação do e-mail aberta pelo link enviado no cadastro. */
export async function verificarEmailComToken(token: string): Promise<string> {
  const data = await apiRequest<{ mensagem: string }>('/auth/email/verificar', {
    method: 'POST',
    auth: false,
    body: { token },
  });

  return data?.mensagem || 'E-mail confirmado.';
}

export async function logout(): Promise<void> {
  await removerDispositivo();
  await limparToken();
  await limparPerfilLocal();
}

export async function estaLogado(): Promise<boolean> {
  return !!(await obterToken());
}
