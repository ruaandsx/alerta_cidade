import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Endereço da API.
 *
 * Desenvolvimento (Expo Go):
 *  1. Endereço salvo na tela de login → "Servidor"
 *  2. EXPO_PUBLIC_API_URL
 *  3. IP da máquina que está servindo o Expo
 *
 * Build de produção:
 *  - usa exclusivamente EXPO_PUBLIC_API_URL, obrigatoriamente HTTPS;
 *  - ignora qualquer endereço salvo no aparelho;
 *  - não descobre servidor na rede local.
 */

const CHAVE_URL = 'apiUrl';
const CHAVE_TOKEN = 'token';
const CHAVE_USUARIO = 'usuario';

const DESENVOLVIMENTO = typeof __DEV__ !== 'undefined' && __DEV__;
const SUPORTA_SECURE_STORE = Platform.OS !== 'web';

/**
 * Slug do município que este build atende.
 *
 * A API identifica o município pelo header X-Municipio. Em desenvolvimento o
 * padrão é `demo`, criado pelas migrações. Em build de produção, defina
 * EXPO_PUBLIC_MUNICIPIO (um app por cidade).
 */
const MUNICIPIO_PADRAO = 'demo';

/**
 * Porta padrão da API em desenvolvimento. A 8080 é a oficial, mas em algumas
 * máquinas ela já está ocupada; por isso o app também testa a 8082 e escolhe a
 * que responde com o /health da API.
 */
const PORTA_API = 8080;
const PORTA_API_ALT = 8082;

export type FonteImagem = { uri: string; headers?: Record<string, string> };

export class ApiError extends Error {
  status?: number;
  campos?: Record<string, string> | null;
  /** Código de negócio devolvido pelo backend, como CADASTRO_INCOMPLETO. */
  codigo?: string | null;

  constructor(
    mensagem: string,
    status?: number,
    campos?: Record<string, string> | null,
    codigo?: string | null,
  ) {
    super(mensagem);
    this.name = 'ApiError';
    this.status = status;
    this.campos = campos ?? null;
    this.codigo = codigo ?? null;
  }
}

let urlEmCache: string | null = null;

function urlDoAmbiente(): string | null {
  const valor = (globalThis as any)?.process?.env?.EXPO_PUBLIC_API_URL as string | undefined;
  return valor && valor.trim() ? valor.trim() : null;
}

function municipioDoAmbiente(): string | null {
  const valor = (globalThis as any)?.process?.env?.EXPO_PUBLIC_MUNICIPIO as string | undefined;
  if (valor && valor.trim()) return valor.trim();
  return DESENVOLVIMENTO ? MUNICIPIO_PADRAO : null;
}

/** Município enviado em todas as requisições; build de produção exige a variável. */
export function obterMunicipio(): string {
  const municipio = municipioDoAmbiente();

  if (!municipio) {
    throw new ApiError(
      'Este build não tem EXPO_PUBLIC_MUNICIPIO configurado. Gere o app com o slug do município.',
    );
  }

  return municipio;
}

function normalizarUrl(valor: string): string {
  let url = valor.trim();

  if (!url) return url;

  if (!/^https?:\/\//i.test(url)) {
    url = `${DESENVOLVIMENTO ? 'http' : 'https'}://${url}`;
  }

  if (!DESENVOLVIMENTO && !/^https:\/\//i.test(url)) {
    throw new Error('Em produção, o endereço da API precisa usar HTTPS.');
  }

  url = url.replace(/\/+$/, '');

  const semProtocolo = url.replace(/^https?:\/\//i, '');
  const temPorta = /:\d+($|\/)/.test(semProtocolo.split('/')[0]);

  if (!temPorta && /^http:\/\//i.test(url)) {
    url = `${url}:${PORTA_API}`;
  }

  return url;
}

function hostDoExpo(): string | null {
  const qualquer = Constants as any;

  const hostUri: string | undefined =
    qualquer?.expoConfig?.hostUri ||
    qualquer?.expoGoConfig?.debuggerHost ||
    qualquer?.manifest2?.extra?.expoGo?.debuggerHost ||
    qualquer?.manifest?.debuggerHost;

  if (!hostUri) return null;

  const host = String(hostUri).split('/')[0].split('?')[0].split(':')[0];
  return host || null;
}

function urlPadrao(): string {
  const ambiente = urlDoAmbiente();
  if (ambiente) return normalizarUrl(ambiente);

  if (!DESENVOLVIMENTO) {
    throw new Error(
      'Este build não tem EXPO_PUBLIC_API_URL configurada. Gere o app com a URL HTTPS da API.',
    );
  }

  const host = hostDoExpo();

  if (host) {
    const normalizado =
      Platform.OS === 'android' && (host === 'localhost' || host === '127.0.0.1')
        ? '10.0.2.2'
        : host;

    return `http://${normalizado}:${PORTA_API}`;
  }

  if (Platform.OS === 'android') return `http://10.0.2.2:${PORTA_API}`;
  return `http://localhost:${PORTA_API}`;
}

/** Mesmo host da URL padrão, na porta alternativa (só desenvolvimento). */
function urlPadraoAlternativa(): string {
  return urlPadrao().replace(new RegExp(`:${PORTA_API}$`), `:${PORTA_API_ALT}`);
}

/** Testa se o servidor responde em /health (usado para escolher o melhor endereço). */
async function servidorResponde(url: string, limiteMs = 3000): Promise<boolean> {
  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), limiteMs);

  try {
    const municipio = municipioDoAmbiente();
    const headers: Record<string, string> = {};

    if (municipio) {
      headers['X-Municipio'] = municipio;
    }

    const resposta = await fetch(`${url}/health`, { signal: controlador.signal, headers });
    if (!resposta.ok) return false;
    const corpo = await resposta.text();
    return /"status"\s*:\s*"UP"/i.test(corpo);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Endereços possíveis em desenvolvimento, em ordem de preferência:
 *  1. IP da máquina do Expo na porta alternativa (8082)
 *  2. EXPO_PUBLIC_API_URL
 *  3. IP da máquina do Expo na porta oficial (8080)
 *
 * A ordem é decidida pelo /health: quem responder com {"status":"UP"} vence.
 */
function candidatosDeUrl(): string[] {
  const lista = [urlPadraoAlternativa(), urlDoAmbiente(), urlPadrao()]
    .filter((valor): valor is string => typeof valor === 'string' && !!valor.trim())
    .map(normalizarUrl);

  return lista.filter((url, indice) => lista.indexOf(url) === indice);
}

/** Escolhe o primeiro endereço que responde; se nenhum responder, mantém o preferido. */
async function descobrirUrl(): Promise<string> {
  const candidatos = candidatosDeUrl();
  if (candidatos.length <= 1) return candidatos[0];

  const testes = await Promise.all(
    candidatos.map(async (url, indice) => ({ url, indice, ok: await servidorResponde(url) })),
  );

  const aprovados = testes.filter((t) => t.ok).sort((a, b) => a.indice - b.indice);
  return aprovados[0]?.url ?? candidatos[0];
}

export async function obterApiUrl(forcar = false): Promise<string> {
  if (!forcar && urlEmCache) return urlEmCache;

  if (DESENVOLVIMENTO) {
    try {
      const salva = await AsyncStorage.getItem(CHAVE_URL);
      if (salva) {
        const normalizada = normalizarUrl(salva);

        // Endereço salvo que não responde mais (mudou de rede, servidor subiu em
        // outra porta) é descartado em vez de quebrar todo o app.
        if (await servidorResponde(normalizada)) {
          urlEmCache = normalizada;
          return urlEmCache;
        }

        await AsyncStorage.removeItem(CHAVE_URL);
      }
    } catch {
      // segue para o padrão
    }
  } else {
    // Build de produção nunca confia em endereço salvo no aparelho.
    await AsyncStorage.removeItem(CHAVE_URL).catch(() => {});
  }

  const ambiente = urlDoAmbiente();

  if (ambiente) {
    urlEmCache = normalizarUrl(ambiente);
    return urlEmCache;
  }

  if (!DESENVOLVIMENTO) {
    throw new ApiError(
      'Este build não tem a URL da API configurada. Fale com o suporte do aplicativo.',
    );
  }

  urlEmCache = await descobrirUrl();
  return urlEmCache;
}

/** Esquece a escolha automática (usado após trocar de rede). */
export function esquecerUrlDetectada(): void {
  urlEmCache = null;
}

export async function definirApiUrl(valor: string): Promise<string> {
  if (!DESENVOLVIMENTO) {
    throw new Error('O endereço do servidor só pode ser alterado em desenvolvimento.');
  }

  const url = normalizarUrl(valor);
  await AsyncStorage.setItem(CHAVE_URL, url);
  urlEmCache = url;
  return url;
}

export async function restaurarApiUrlPadrao(): Promise<string> {
  if (!DESENVOLVIMENTO) {
    throw new Error('O endereço do servidor só pode ser alterado em desenvolvimento.');
  }

  await AsyncStorage.removeItem(CHAVE_URL);
  urlEmCache = null;
  return await obterApiUrl();
}

/**
 * O token fica no SecureStore (Keychain/Keystore). A leitura abaixo também
 * migra a sessão antiga que ainda estiver no AsyncStorage e apaga a cópia
 * em texto plano.
 */
export async function obterToken(): Promise<string | null> {
  if (SUPORTA_SECURE_STORE) {
    try {
      const seguro = await SecureStore.getItemAsync(CHAVE_TOKEN);
      if (seguro) return seguro;
    } catch {
      // segue para a migração/fallback
    }
  }

  try {
    const legado = await AsyncStorage.getItem(CHAVE_TOKEN);
    if (!legado) return null;

    if (SUPORTA_SECURE_STORE) {
      await SecureStore.setItemAsync(CHAVE_TOKEN, legado);
    }

    await AsyncStorage.removeItem(CHAVE_TOKEN);
    return legado;
  } catch {
    return null;
  }
}

export async function salvarToken(token: string): Promise<void> {
  if (SUPORTA_SECURE_STORE) {
    await SecureStore.setItemAsync(CHAVE_TOKEN, token);
    await AsyncStorage.removeItem(CHAVE_TOKEN).catch(() => {});
    return;
  }

  // Web não tem SecureStore; o alvo do app é Android/iOS.
  await AsyncStorage.setItem(CHAVE_TOKEN, token);
}

export async function limparToken(): Promise<void> {
  if (SUPORTA_SECURE_STORE) {
    await SecureStore.deleteItemAsync(CHAVE_TOKEN).catch(() => {});
  }
  await AsyncStorage.removeItem(CHAVE_TOKEN).catch(() => {});
}

export async function limparPerfilLocal(): Promise<void> {
  await AsyncStorage.removeItem(CHAVE_USUARIO).catch(() => {});
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  /** Desliga o envio do token (login, cadastro...). */
  auth?: boolean;
  /** Quando true, body já é FormData. */
  form?: boolean;
};

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const base = await obterApiUrl();
  const token = options.auth === false ? null : await obterToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Municipio': obterMunicipio(),
  };

  if (options.body !== undefined && !options.form) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;

  try {
    response = await fetch(`${base}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : options.form
            ? options.body
            : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      `Não foi possível conectar em ${base}. Confira se o servidor está ligado e se o celular está na mesma rede.`,
    );
  }

  if (response.status === 204) {
    return null as T;
  }

  const texto = await response.text();
  let dados: any = null;

  if (texto) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = texto;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && options.auth !== false) {
      await limparToken();
    }

    const mensagem =
      (dados && typeof dados === 'object' && (dados.mensagem || dados.message || dados.erro)) ||
      (typeof dados === 'string' && dados) ||
      `Erro ${response.status} ao acessar o servidor.`;

    throw new ApiError(
      String(mensagem),
      response.status,
      dados?.campos ?? null,
      dados?.codigo ?? null,
    );
  }

  return dados as T;
}

/** A API devolve páginas em `{ content: [...] }`; aqui já sai a lista pronta. */
export function extrairLista<T>(dados: any): T[] {
  if (!dados) return [];
  if (Array.isArray(dados)) return dados as T[];
  if (Array.isArray(dados.content)) return dados.content as T[];
  return [];
}

export async function fonteImagem(
  ocorrenciaId?: number,
  temImagem?: boolean,
): Promise<FonteImagem | null> {
  if (!ocorrenciaId || temImagem === false) return null;

  const [base, token] = await Promise.all([obterApiUrl(), obterToken()]);

  // O token vai apenas no cabeçalho Authorization. A API não aceita mais
  // ?token=, e a URL não deve carregar credencial em log/histórico.
  const headers: Record<string, string> = {
    'X-Municipio': obterMunicipio(),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return {
    uri: `${base}/ocorrencias/${ocorrenciaId}/imagem`,
    headers,
  };
}

/** URL absoluta para endpoints que ainda não existem no helper. */
export async function urlAbsoluta(caminho: string): Promise<string> {
  const base = await obterApiUrl();
  return `${base}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
}
