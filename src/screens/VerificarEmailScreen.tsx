import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import Botao from '../components/Botao';
import Header from '../components/Header';
import {
  FONTE_MAXIMA,
  cores,
  espaco,
  layout,
  raio,
  tipografia,
} from '../theme/tokens';
import { ICONE } from '../theme/icones';
import { verificarEmailComToken } from '../services/authService';

type Props = { route?: any; navigation?: any };

export default function VerificarEmailScreen({ route, navigation }: Props) {
  const token: string = route?.params?.token ?? '';
  const executado = useRef(false);

  const [estado, setEstado] = useState<'verificando' | 'ok' | 'erro'>('verificando');
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    if (!token) {
      setEstado('erro');
      setMensagem('Este link não trouxe um código válido.');
      return;
    }

    if (executado.current) return;
    executado.current = true;

    verificarEmailComToken(token)
      .then((resposta) => {
        setEstado('ok');
        setMensagem(resposta);
      })
      .catch((e: any) => {
        setEstado('erro');
        setMensagem(e?.message || 'O link pode ter expirado. Peça um novo e-mail de confirmação.');
      });
  }, [token]);

  const sucesso = estado === 'ok';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Header
        variante="tela"
        titulo="Confirmar e-mail"
        onVoltar={() => navigation?.goBack?.()}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.circulo}>
            {estado === 'verificando' ? (
              <ActivityIndicator color={cores.marca.azul} />
            ) : (
              <Ionicons
                name={sucesso ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                size={layout.icone['4']}
                color={sucesso ? cores.marca.azul : cores.estado.erroTexto}
              />
            )}
          </View>

          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.titulo}>
            {estado === 'verificando'
              ? 'Confirmando...'
              : sucesso
                ? 'E-mail confirmado'
                : 'Não foi possível confirmar'}
          </Text>

          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.descricao}>
            {estado === 'verificando' ? 'Aguarde um instante.' : mensagem}
          </Text>
        </View>

        {estado !== 'verificando' ? (
          <Botao
            titulo={sucesso ? 'Ir para o início' : 'Voltar para o login'}
            icone={ICONE.avancar}
            onPress={() => navigation?.replace?.(sucesso ? 'Home' : 'Login')}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.superficie.fundo },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: espaco['6'],
    paddingVertical: espaco['8'],
    gap: espaco['6'],
  },
  hero: { alignItems: 'center', gap: espaco['2'] },
  circulo: {
    width: 96,
    height: 96,
    borderRadius: raio.pill,
    backgroundColor: cores.superficie.azul,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espaco['2'],
  },
  titulo: { ...tipografia.tituloTela, color: cores.texto.principal, textAlign: 'center' },
  descricao: {
    ...tipografia.corpo,
    color: cores.texto.secundario,
    textAlign: 'center',
  },
});
