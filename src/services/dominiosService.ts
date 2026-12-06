import { apiRequest } from './api';

/**
 * Valores de apoio do cadastro e da nova solicitação.
 *
 * `/dominios` é público e usa o header X-Municipio. Ele já entrega bairros,
 * documentos legais vigentes, gêneros e a idade mínima da cidade, então o app
 * não precisa de rotas administrativas para montar o formulário.
 */

export type OpcaoDominio = {
  valor: string;
  label: string;
};

export type BairroDominio = {
  id: number;
  nome: string;
};

export type DocumentoLegalDominio = {
  id: number;
  tipo: string;
  tipoLabel: string;
  versao: string;
  url: string;
  vigenteDesde?: string;
};

export type Dominios = {
  categorias: OpcaoDominio[];
  urgencias: OpcaoDominio[];
  status: OpcaoDominio[];
  statusSuporte: OpcaoDominio[];
  secretarias: OpcaoDominio[];
  generos: OpcaoDominio[];
  bairros: BairroDominio[];
  documentosLegais: DocumentoLegalDominio[];
  idadeMinima: number;
};

export async function obterDominios(): Promise<Dominios> {
  return await apiRequest<Dominios>('/dominios', { auth: false });
}

export function documentoPorTipo(
  dominios: Dominios | null,
  tipo: string,
): DocumentoLegalDominio | undefined {
  return dominios?.documentosLegais?.find((documento) => documento.tipo === tipo);
}
