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
import { redefinirSenhaComToken } from '../services/authService';

type Props = { route?: any; navigation?: any };

export default function NovaSenhaScreen({ route, navigation }: Props) {
  const token: string = route?.params?.token ?? '';

  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erroNova, setErroNova] = useState('');
  const [erroConfirmacao, setErroConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [concluido, setConcluido] = useState(false);

  async function salvar() {
    const erros = { nova: '', confirmacao: '' };

    if (novaSenha.length < 8 || novaSenha.length > 100) {
      erros.nova = 'A senha deve ter entre 8 e 100 caracteres.';
    } else if (!/[A-Za-z]/.test(novaSenha) || !/\d/.test(novaSenha)) {
      erros.nova = 'Use pelo menos uma letra e um número.';
    }

    if (confirmacao !== novaSenha) {
      erros.confirmacao = 'A confirmação não confere com a nova senha.';
    }

    setErroNova(erros.nova);
    setErroConfirmacao(erros.confirmacao);

    if (erros.nova || erros.confirmacao) return;

    try {
      setEnviando(true);
      await redefinirSenhaComToken(token, novaSenha);
      setConcluido(true);
    } catch (e: any) {
      Alert.alert(
        'Não foi possível alterar',
        e?.message || 'O link pode ter expirado. Peça um novo link de recuperação.',
      );
    } finally {
      setEnviando(false);
    }
  }

  if (!token) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Header
          variante="tela"
          titulo="Nova senha"
          onVoltar={() => navigation?.goBack?.()}
        />

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <View style={styles.circulo}>
              <Ionicons
                name="alert-circle-outline"
                size={layout.icone['4']}
                color={cores.estado.erroTexto}
              />
            </View>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.titulo}>
              Link incompleto
            </Text>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.descricao}>
              Este link não trouxe um código válido. Peça um novo link de recuperação.
            </Text>
          </View>

          <Botao
            titulo="Pedir novo link"
            icone={ICONE.email}
            onPress={() => navigation?.replace?.('EsqueciSenha')}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (concluido) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Header
          variante="tela"
          titulo="Nova senha"
          onVoltar={() => navigation?.goBack?.()}
        />

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <View style={styles.circulo}>
              <Ionicons
                name="checkmark-circle-outline"
                size={layout.icone['4']}
                color={cores.marca.azul}
              />
            </View>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.titulo}>
              Senha alterada
            </Text>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.descricao}>
              Entre com a nova senha para continuar.
            </Text>
          </View>

          <Botao
            titulo="Ir para o login"
            icone={ICONE.avancar}
            onPress={() => navigation?.replace?.('Login')}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Header
        variante="tela"
        titulo="Nova senha"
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
              <Ionicons name="lock-open-outline" size={layout.icone['4']} color={cores.marca.azul} />
            </View>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.titulo}>
              Crie sua nova senha
            </Text>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.descricao}>
              Use entre 8 e 100 caracteres, com pelo menos uma letra e um número.
            </Text>
          </View>

          <View style={styles.formulario}>
            <Campo
              rotulo="Nova senha"
              valor={novaSenha}
              aoMudar={(texto) => {
                setNovaSenha(texto);
                if (erroNova) setErroNova('');
              }}
              placeholder="Sua nova senha"
              seguro
              capitalizacao="none"
              erro={erroNova || undefined}
              acessibilidadeLabel="Nova senha"
            />

            <Campo
              rotulo="Repita a nova senha"
              valor={confirmacao}
              aoMudar={(texto) => {
                setConfirmacao(texto);
                if (erroConfirmacao) setErroConfirmacao('');
              }}
              placeholder="Repita a nova senha"
              seguro
              capitalizacao="none"
              erro={erroConfirmacao || undefined}
              aoEnviar={salvar}
              acessibilidadeLabel="Confirmação da nova senha"
            />

            <Botao
              titulo={enviando ? 'Salvando...' : 'Salvar nova senha'}
              icone="checkmark"
              onPress={salvar}
              carregando={enviando}
            />
          </View>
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
});
