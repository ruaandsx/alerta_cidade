import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Botao from '../components/Botao';
import FormularioCpf, {
  VALORES_CPF_INICIAIS,
  type ErrosCpf,
  type ValoresCpf,
} from '../components/FormularioCpf';
import Header from '../components/Header';
import { FONTE_MAXIMA, cores, espaco, tipografia } from '../theme/tokens';
import { completarCadastro } from '../services/authService';
import { obterDominios, type Dominios } from '../services/dominiosService';
import { cpfValido, dataParaIso, idadeEmAnos, somenteDigitos } from '../utils/formularios';

type Props = { navigation?: any };

/**
 * Contas criadas antes da exigência do CPF continuam lendo ocorrências, mas só
 * abrem novas depois de completar o cadastro. Esta tela envia apenas os dados
 * que faltam; nome, e-mail e senha não são alterados.
 */
export default function CompleteRegisterScreen({ navigation }: Props) {
  const [dados, setDados] = useState<ValoresCpf>(VALORES_CPF_INICIAIS);
  const [dominios, setDominios] = useState<Dominios | null>(null);
  const [erros, setErros] = useState<ErrosCpf>({});
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    obterDominios()
      .then(setDominios)
      .catch(() => {
        Alert.alert(
          'Não foi possível carregar',
          'Não conseguimos buscar bairros e documentos. Confira a conexão e tente novamente.',
        );
      });
  }, []);

  function atualizar(parcial: Partial<ValoresCpf>) {
    setDados((atual) => ({ ...atual, ...parcial }));
  }

  function validar(): boolean {
    const novos: ErrosCpf = {};

    if (!cpfValido(dados.cpf)) {
      novos.cpf = 'CPF inválido. Confira os números.';
    }

    const celular = somenteDigitos(dados.celular);
    if (celular.length < 10 || celular.length > 11) {
      novos.celular = 'Informe o celular com DDD.';
    }

    const nascimentoIso = dataParaIso(dados.dataNascimento);
    if (!nascimentoIso) {
      novos.dataNascimento = 'Informe a data no formato DD/MM/AAAA.';
    } else {
      const idade = idadeEmAnos(nascimentoIso);
      const minima = dominios?.idadeMinima ?? 18;

      if (idade == null || idade < minima) {
        novos.dataNascimento = `É necessário ter pelo menos ${minima} anos.`;
      }
    }

    if (!dados.genero) {
      novos.genero = 'Escolha uma opção.';
    }

    const temBairros = (dominios?.bairros?.length ?? 0) > 0;
    if (!dados.naoMorador && temBairros && dados.bairroId == null) {
      novos.bairroId = 'Escolha seu bairro.';
    }

    if (!dados.aceitouTermos) {
      novos.aceitouTermos = 'É necessário aceitar os Termos de uso.';
    }

    if (!dados.aceitouPrivacidade) {
      novos.aceitouPrivacidade = 'É necessário aceitar a Política de privacidade.';
    }

    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function salvar() {
    if (!validar()) {
      Alert.alert('Confira os dados', 'Alguns campos precisam de atenção.');
      return;
    }

    try {
      setCarregando(true);

      await completarCadastro({
        cpf: somenteDigitos(dados.cpf),
        celular: somenteDigitos(dados.celular),
        dataNascimento: dataParaIso(dados.dataNascimento) as string,
        genero: dados.genero as string,
        bairroId: dados.naoMorador ? null : dados.bairroId,
        naoMorador: dados.naoMorador,
        aceitouTermos: dados.aceitouTermos,
        aceitouPrivacidade: dados.aceitouPrivacidade,
      });

      Alert.alert('Cadastro completo', 'Agora você já pode registrar ocorrências.', [
        { text: 'Continuar', onPress: () => navigation?.replace?.('Home') },
      ]);
    } catch (e: any) {
      Alert.alert('Erro', e?.message || 'Não foi possível completar o cadastro.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header
        variante="tela"
        titulo="Completar cadastro"
        subtitulo="Falta pouco para registrar ocorrências"
        onVoltar={() => navigation?.goBack?.()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.texto}>
            Sua conta foi criada antes da exigência do CPF. Para registrar ocorrências, confirme
            seus dados pessoais. Nome, e-mail e senha continuam iguais.
          </Text>

          <FormularioCpf valores={dados} aoMudar={atualizar} dominios={dominios} erros={erros} />

          <Botao
            titulo={carregando ? 'Salvando...' : 'Salvar e continuar'}
            onPress={salvar}
            carregando={carregando}
            estilo={styles.botao}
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
    paddingHorizontal: espaco['5'],
    paddingTop: espaco['5'],
    paddingBottom: espaco['10'],
    gap: espaco['5'],
  },
  texto: { ...tipografia.corpoPequeno, color: cores.texto.secundario },
  botao: { marginTop: espaco['2'] },
});
