import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { apiRequest } from './api';

/**
 * Push do Expo.
 *
 * A permissão é pedida só quando o cidadão registra a primeira solicitação,
 * nunca na abertura do app. O token fica guardado apenas para ser removido no
 * logout. Qualquer falha de push é silenciosa: o app continua funcionando sem
 * notificação.
 */

const CHAVE_TOKEN_PUSH = 'tokenPush';

const SUPORTA_PUSH = Platform.OS === 'android' || Platform.OS === 'ios';

if (SUPORTA_PUSH) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

function projectId(): string | undefined {
  const extra = Constants?.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? (Constants as any)?.easConfig?.projectId ?? undefined;
}

export async function tokenPushSalvo(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CHAVE_TOKEN_PUSH);
  } catch {
    return null;
  }
}

async function obterTokenExpo(): Promise<string | null> {
  if (!SUPORTA_PUSH || !Device.isDevice) return null;

  const atual = await Notifications.getPermissionsAsync();
  let status = atual.status;

  if (status !== 'granted') {
    const pedido = await Notifications.requestPermissionsAsync();
    status = pedido.status;
  }

  if (status !== 'granted') return null;

  const projeto = projectId();
  const resultado = await Notifications.getExpoPushTokenAsync(
    projeto ? { projectId: projeto } : undefined,
  );

  return resultado?.data || null;
}

/** Pede a permissão e registra o aparelho. Chamado após a primeira solicitação. */
export async function registrarDispositivo(): Promise<void> {
  try {
    const token = await obterTokenExpo();
    if (!token) return;

    await apiRequest('/dispositivos', {
      method: 'POST',
      body: { tokenExpo: token, plataforma: Platform.OS },
    });

    await AsyncStorage.setItem(CHAVE_TOKEN_PUSH, token);
  } catch {
    // Push é opcional. Sem permissão, sem projeto ou sem rede, segue o fluxo.
  }
}

/** Remove o token do aparelho antes de limpar a sessão. */
export async function removerDispositivo(): Promise<void> {
  try {
    const token = await tokenPushSalvo();
    if (token) {
      await apiRequest(`/dispositivos/${encodeURIComponent(token)}`, { method: 'DELETE' });
    }
  } catch {
    // Sem rede o token expira sozinho no servidor; não bloqueia o logout.
  } finally {
    await AsyncStorage.removeItem(CHAVE_TOKEN_PUSH).catch(() => {});
  }
}

/** Extrai o id da ocorrência do payload do push. */
export function ocorrenciaDoPush(
  resposta: Notifications.NotificationResponse | null | undefined,
): number | null {
  const dados = resposta?.notification?.request?.content?.data as
    | { ocorrenciaId?: number | string }
    | undefined;

  const id = Number(dados?.ocorrenciaId);
  return Number.isFinite(id) && id > 0 ? id : null;
}
