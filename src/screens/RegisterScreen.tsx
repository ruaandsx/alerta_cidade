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
import Campo from '../components/Campo';
import FormularioCpf, {
  VALORES_CPF_INICIAIS,
  type ErrosCpf,
  type ValoresCpf,
} from '../components/FormularioCpf';
import Header from '../components/Header';
import { FONTE_MAXIMA, cores, espaco, tipografia } from '../theme/tokens';
import { ICONE } from '../theme/icones';
import { cadastrar } from '../services/authService';
import { obterDominios, type Dominios } from '../services/dominiosService';
import {
  cpfValido,
  dataParaIso,
  idadeEmAnos,
  somenteDigitos,
} from '../utils/formularios';

export default function RegisterScreen({ navigation }: any) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacaoSenha, setConfirmacaoSenha] = useState('');
  const [dadosCpf, setDadosCpf] = useState<ValoresCpf>(VALORES_CPF_INICIAIS);
  const [dominios, setDominios] = useState<Dominios | null>(null);
  const [erros, setErros] = useState<ErrosCpf & { nome?: string; email?: string; senha?: string }>({});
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

  function atualizarCpf(parcial: Partial<ValoresCpf>) {
    setDadosCpf((atual) => ({ ...atual, ...parcial }));
  }

  function validar(): boolean {
    const novos: ErrosCpf & { nome?: string; email?: string; senha?: string } = {};

    if (nome.trim().length < 3) {
      novos.nome = 'Informe seu nome completo (mínimo 3 letras).';
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      novos.email = 'Confira o e-mail informado.';
    }

    if (senha.length < 8) {
      novos.senha = 'A senha precisa ter pelo menos 8 caracteres.';
    } else if (senha !== confirmacaoSenha) {
      novos.senha = 'As senhas não coincidem.';
    }

    if (!cpfValido(dadosCpf.cpf)) {
      novos.cpf = 'CPF inválido. Confira os números.';
    }

    const celular = somenteDigitos(dadosCpf.celular);
    if (celular.length < 10 || celular.length > 11) {
      novos.celular = 'Informe o celular com DDD.';
    }

    const nascimentoIso = dataParaIso(dadosCpf.dataNascimento);
    if (!nascimentoIso) {
      novos.dataNascimento = 'Informe a data no formato DD/MM/AAAA.';
    } else {
      const idade = idadeEmAnos(nascimentoIso);
      const minima = dominios?.idadeMinima ?? 18;

      if (idade == null || idade < minima) {
        novos.dataNascimento = `É necessário ter pelo menos ${minima} anos.`;
      }
    }

    if (!dadosCpf.genero) {
      novos.genero = 'Escolha uma opção.';
    }

    const temBairros = (dominios?.bairros?.length ?? 0) > 0;
    if (!dadosCpf.naoMorador && temBairros && dadosCpf.bairroId == null) {
      novos.bairroId = 'Escolha seu bairro.';
    }

    if (!dadosCpf.aceitouTermos) {
      novos.aceitouTermos = 'É necessário aceitar os Termos de uso.';
    }

    if (!dadosCpf.aceitouPrivacidade) {
      novos.aceitouPrivacidade = 'É necessário aceitar a Política de privacidade.';
    }

    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function criarConta() {
    if (!validar()) {
      Alert.alert('Confira os dados', 'Alguns campos precisam de atenção.');
      return;
    }

    const nascimentoIso = dataParaIso(dadosCpf.dataNascimento) as string;

    try {
      setCarregando(true);

      await cadastrar({
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        cpf: somenteDigitos(dadosCpf.cpf),
        celular: somenteDigitos(dadosCpf.celular),
        dataNascimento: nascimentoIso,
        genero: dadosCpf.genero as string,
        bairroId: dadosCpf.naoMorador ? null : dadosCpf.bairroId,
        naoMorador: dadosCpf.naoMorador,
        senha,
        confirmacaoSenha,
        aceitouTermos: dadosCpf.aceitouTermos,
        aceitouPrivacidade: dadosCpf.aceitouPrivacidade,
      });

      navigation?.replace?.('Home');
    } catch (e: any) {
      Alert.alert('Erro ao cadastrar', e?.message || 'Não foi possível criar a conta.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header
        variante="tela"
        titulo="Criar conta"
        subtitulo="Leva menos de um minuto."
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
          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.title}>
            Seus dados
          </Text>
          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.subtitle}>
            Depois de criar a conta você já pode registrar uma ocorrência.
          </Text>

          <View style={styles.formulario}>
            <Campo
              rotulo="Nome completo"
              valor={nome}
              aoMudar={(texto) => {
                setNome(texto);
                if (erros.nome) setErros((e) => ({ ...e, nome: undefined }));
              }}
              placeholder="Como você quer ser chamado"
              icone={ICONE.perfil}
              capitalizacao="words"
              erro={erros.nome}
              acessibilidadeLabel="Campo de nome completo"
            />

            <Campo
              rotulo="E-mail"
              valor={email}
              aoMudar={(texto) => {
                setEmail(texto);
                if (erros.email) setErros((e) => ({ ...e, email: undefined }));
              }}
              placeholder="seuemail@exemplo.com"
              icone={ICONE.email}
              teclado="email-address"
              capitalizacao="none"
              autoCorrecao={false}
              erro={erros.email}
              acessibilidadeLabel="Campo de e-mail"
            />

            <Campo
              rotulo="Senha"
              valor={senha}
              aoMudar={(texto) => {
                setSenha(texto);
                if (erros.senha) setErros((e) => ({ ...e, senha: undefined }));
              }}
              placeholder="Mínimo de 8 caracteres"
              ajuda="Use pelo menos 8 caracteres."
              seguro
              capitalizacao="none"
              erro={erros.senha}
              acessibilidadeLabel="Campo de senha"
            />

            <Campo
              rotulo="Confirmar senha"
              valor={confirmacaoSenha}
              aoMudar={(texto) => {
                setConfirmacaoSenha(texto);
                if (erros.senha) setErros((e) => ({ ...e, senha: undefined }));
              }}
              placeholder="Repita a senha"
              seguro
              capitalizacao="none"
              erro={erros.senha}
              acessibilidadeLabel="Campo de confirmação de senha"
            />
          </View>

          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.secao}>
            Dados pessoais
          </Text>

          <FormularioCpf
            valores={dadosCpf}
            aoMudar={atualizarCpf}
            dominios={dominios}
            erros={erros}
          />

          <Botao
            titulo={carregando ? 'Criando conta...' : 'Cadastrar'}
            onPress={criarConta}
            carregando={carregando}
            estilo={styles.botao}
          />

          <Botao
            titulo="Já tenho conta"
            variante="texto"
            onPress={() => navigation?.navigate?.('Login')}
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
  },
  title: { ...tipografia.tituloTela, color: cores.texto.principal, marginBottom: espaco['1'] },
  subtitle: {
    ...tipografia.corpoPequeno,
    color: cores.texto.secundario,
    marginBottom: espaco['5'],
  },
  secao: {
    ...tipografia.tituloSecao,
    color: cores.texto.principal,
    marginTop: espaco['6'],
    marginBottom: espaco['3'],
  },
  formulario: { gap: espaco['4'] },
  botao: { marginTop: espaco['6'] },
});
