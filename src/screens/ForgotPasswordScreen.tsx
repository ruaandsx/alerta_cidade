import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import Botao from '../components/Botao';
import Campo from '../components/Campo';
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
import { solicitarRecuperacaoSenha } from '../services/authService';

type Props = { navigation?: any };

export default function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erroEmail, setErroEmail] = useState('');

  async function enviar() {
    const limpo = email.trim().toLowerCase();

    if (!limpo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo)) {
      setErroEmail('Informe um e-mail válido.');
      return;
    }

    setErroEmail('');
    setEnviando(true);

    try {
      const resposta = await solicitarRecuperacaoSenha(limpo);
      setMensagem(resposta);
    } catch (e: any) {
      Alert.alert(
        'Não foi possível enviar',
        e?.message || 'Tente novamente em alguns instantes.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <Header
        variante="tela"
        titulo="Esqueci minha senha"
        onVoltar={() => navigation?.goBack?.()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View style={styles.circulo}>
              <Ionicons name="key-outline" size={layout.icone['4']} color={cores.marca.azul} />
            </View>

            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.titulo}>
              Recuperar acesso
            </Text>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.descricao}>
              Informe o e-mail da sua conta. Se ele existir, enviaremos um link para você criar
              uma nova senha.
            </Text>
          </View>

          {mensagem ? (
            <View style={styles.sucesso}>
              <Ionicons
                name="mail-unread-outline"
                size={layout.icone['2']}
                color={cores.marca.azulEscuro}
              />
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.sucessoTexto}>
                {mensagem}
              </Text>
            </View>
          ) : (
            <View style={styles.formulario}>
              <Campo
                rotulo="E-mail da conta"
                valor={email}
                aoMudar={(texto) => {
                  setEmail(texto);
                  if (erroEmail) setErroEmail('');
                }}
                placeholder="voce@exemplo.com"
                icone={ICONE.email}
                teclado="email-address"
                capitalizacao="none"
                autoCorrecao={false}
                erro={erroEmail || undefined}
                aoEnviar={enviar}
                acessibilidadeLabel="E-mail da conta"
              />

              <Botao
                titulo={enviando ? 'Enviando...' : 'Enviar link'}
                icone={ICONE.enviar}
                onPress={enviar}
                carregando={enviando}
              />
            </View>
          )}

          <View style={styles.aviso}>
            <Ionicons
              name={ICONE.ajuda}
              size={layout.icone['2']}
              color={cores.marca.azulEscuro}
            />
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.avisoTexto}>
              Por segurança, a resposta é sempre a mesma, mesmo que o e-mail não esteja
              cadastrado. O link vale por 30 minutos e só pode ser usado uma vez.
            </Text>
          </View>

          <Botao
            titulo="Voltar para o login"
            variante="secundario"
            icone={ICONE.voltar}
            onPress={() => navigation?.goBack?.()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.superficie.fundo },
  flex: { flex: 1 },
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
  formulario: { gap: espaco['4'] },
  sucesso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espaco['2'],
    backgroundColor: cores.superficie.azul,
    borderRadius: raio['2'],
    padding: espaco['4'],
  },
  sucessoTexto: { ...tipografia.corpo, color: cores.texto.principal, flex: 1 },
  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espaco['2'],
    backgroundColor: cores.superficie.suave,
    borderRadius: raio['2'],
    borderWidth: 1,
    borderColor: cores.borda.suave,
    padding: espaco['3'],
  },
  avisoTexto: { ...tipografia.corpoPequeno, color: cores.texto.secundario, flex: 1 },
});
