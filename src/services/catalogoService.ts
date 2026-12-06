import { apiRequest, extrairLista } from './api';

/**
 * Catálogo de serviços da prefeitura.
 *
 * As rotas /catalogo exigem sessão e respeitam o município do token. O cidadão
 * só enxerga serviços ativos da própria cidade; a secretaria e o prazo da
 * ocorrência são definidos pelo serviço escolhido.
 */

export type SecretariaCatalogo = {
  id: number;
  nome: string;
  sigla?: string | null;
  totalServicos: number;
};

export type ServicoResumo = {
  id: number;
  nome: string;
  descricao?: string | null;
  tipo: string;
  tipoLabel?: string;
  prazoDias: number;
  secretaria?: { id: number; nome: string } | null;
};

export type ServicoCampo = {
  id: number;
  chave: string;
  rotulo: string;
  tipo: string;
  tipoLabel?: string;
  obrigatorio: boolean;
  /** Opções separadas por "|" quando o tipo é OPCAO. */
  opcoes?: string | null;
  ajuda?: string | null;
  ordem?: number | null;
};

export type ServicoDocumento = {
  id: number;
  nome: string;
  obrigatorio: boolean;
  ordem?: number | null;
};

export type Servico = {
  id: number;
  secretariaId: number;
  secretariaNome: string;
  nome: string;
  descricao?: string | null;
  tipo: string;
  tipoLabel?: string;
  nivel?: string | null;
  prazoDias: number;
  palavrasChave?: string | null;
  textoAjuda?: string | null;
  ativo: boolean;
  ordem?: number | null;
  campos: ServicoCampo[];
  documentos: ServicoDocumento[];
};

export type BuscaCatalogo = {
  resultados: ServicoResumo[];
  sugestao?: ServicoResumo | null;
};

export async function listarSecretarias(): Promise<SecretariaCatalogo[]> {
  const dados = await apiRequest('/catalogo/secretarias');
  return extrairLista<SecretariaCatalogo>(dados);
}

export async function listarServicosDaSecretaria(
  secretariaId: number,
): Promise<ServicoResumo[]> {
  const dados = await apiRequest(`/catalogo/secretarias/${secretariaId}/servicos`);
  return extrairLista<ServicoResumo>(dados);
}

export async function buscarServico(id: number): Promise<Servico> {
  return await apiRequest(`/catalogo/servicos/${id}`);
}

export async function buscarCatalogo(termo: string): Promise<BuscaCatalogo> {
  const dados = await apiRequest<BuscaCatalogo>(
    `/catalogo/busca?q=${encodeURIComponent(termo.trim())}`,
  );

  return {
    resultados: dados?.resultados ?? [],
    sugestao: dados?.sugestao ?? null,
  };
}

/** Divide a string de opções do campo em uma lista limpa. */
export function opcoesDoCampo(campo?: ServicoCampo | null): string[] {
  if (!campo?.opcoes) return [];

  return campo.opcoes
    .split('|')
    .map((opcao) => opcao.trim())
    .filter(Boolean);
}
