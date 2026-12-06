import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import Botao from '../components/Botao';
import Campo from '../components/Campo';
import Header from '../components/Header';
import Seletor from '../components/Seletor';
import {
  FONTE_MAXIMA,
  cores,
  espaco,
  layout,
  raio,
  tipografia,
} from '../theme/tokens';
import {
  ICONE,
  ICONE_CATEGORIA,
  ICONE_URGENCIA,
  type NomeIcone,
} from '../theme/icones';
import {
  criarOcorrencia,
  atualizarOcorrencia,
  ROTULO_CATEGORIA,
  ROTULO_URGENCIA,
  type CategoriaOcorrencia,
  type UrgenciaOcorrencia,
  type Ocorrencia,
} from '../services/ocorrenciaService';
import { registrarDispositivo } from '../services/notificacoes';
import {
  buscarServico,
  listarSecretarias,
  listarServicosDaSecretaria,
  opcoesDoCampo,
  type SecretariaCatalogo,
  type Servico,
  type ServicoCampo,
  type ServicoResumo,
} from '../services/catalogoService';
import { ApiError, fonteImagem, type FonteImagem } from '../services/api';
import { useUsuarioLogado } from '../hooks/useUsuarioLogado';
import { dataParaIso, mascaraCelular, mascaraData } from '../utils/formularios';

type Props = { navigation?: any; route?: any };

const CATEGORIAS = (Object.keys(ROTULO_CATEGORIA) as CategoriaOcorrencia[]).map((api) => ({
  api,
  rotulo: ROTULO_CATEGORIA[api],
  icone: ICONE_CATEGORIA[api] as NomeIcone,
}));

const URGENCIAS: { api: UrgenciaOcorrencia; rotulo: string; icone: NomeIcone; cor: string }[] = [
  { api: 'BAIXA', rotulo: ROTULO_URGENCIA.BAIXA, icone: ICONE_URGENCIA.BAIXA, cor: cores.urgencia.baixa },
  { api: 'MEDIA', rotulo: ROTULO_URGENCIA.MEDIA, icone: ICONE_URGENCIA.MEDIA, cor: cores.urgencia.media },
  { api: 'ALTA', rotulo: ROTULO_URGENCIA.ALTA, icone: ICONE_URGENCIA.ALTA, cor: cores.urgencia.alta },
];

/** Chaves que já têm um bloco próprio na tela. */
const CHAVES_COM_BLOCO = new Set([
  'descricao',
  'pergunta',
  'localizacao',
  'localizacao_opcional',
  'foto_opcional',
]);

function campoPorChave(campos: ServicoCampo[], chaves: string[]): ServicoCampo | undefined {
  return campos.find((campo) => chaves.includes(campo.chave));
}

export default function NewReportScreen({ navigation, route }: Props) {
  const ocorrenciaEditando: Ocorrencia | null = route?.params?.ocorrencia || null;
  const editandoServico = !!ocorrenciaEditando?.servico;
  const { usuario } = useUsuarioLogado();

  const [secretarias, setSecretarias] = useState<SecretariaCatalogo[]>([]);
  const [secretariaId, setSecretariaId] = useState<number | null>(null);
  const [servicos, setServicos] = useState<ServicoResumo[]>([]);
  const [servicoId, setServicoId] = useState<number | null>(null);
  const [servico, setServico] = useState<Servico | null>(null);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(false);
  const [catalogoCarregado, setCatalogoCarregado] = useState(!!ocorrenciaEditando);

  const [categoria, setCategoria] = useState<CategoriaOcorrencia | null>(null);
  const [descricao, setDescricao] = useState('');
  const [rua, setRua] = useState('');
  const [bairro, setBairro] = useState('');
  const [referencia, setReferencia] = useState('');
  const [urgencia, setUrgencia] = useState<UrgenciaOcorrencia | null>(null);
  const [imagemBase64, setImagemBase64] = useState<string | null>(null);
  const [imagemExistente, setImagemExistente] = useState<FonteImagem | null>(null);
  const [coordenadas, setCoordenadas] = useState<{ latitude: number; longitude: number } | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const campos = servico?.campos ?? [];
  const campoDescricao = campoPorChave(campos, ['descricao', 'pergunta']);
  const campoLocalizacao = campoPorChave(campos, ['localizacao', 'localizacao_opcional']);
  const camposPersonalizados = useMemo(
    () => campos.filter((campo) => !CHAVES_COM_BLOCO.has(campo.chave)),
    [campos],
  );

  const editando = !!ocorrenciaEditando;
  const catalogoVazio = catalogoCarregado && secretarias.length === 0;
  const secretariaSemServicos =
    catalogoCarregado && secretariaId != null && servicos.length === 0 && !carregandoCatalogo;
  const mostrarCategoria = editando
    ? !editandoServico && !servico
    : !servico && (catalogoVazio || secretariaSemServicos);

  useEffect(() => {
    if (ocorrenciaEditando) {
      setCategoria(ocorrenciaEditando.categoria || null);
      setDescricao(ocorrenciaEditando.descricao || '');
      setRua(ocorrenciaEditando.rua || '');
      setBairro(ocorrenciaEditando.bairro === 'Não informado' ? '' : ocorrenciaEditando.bairro || '');
      setReferencia(
        ocorrenciaEditando.referencia === 'App Mobile' ? '' : ocorrenciaEditando.referencia || '',
      );
      setUrgencia(ocorrenciaEditando.urgencia || null);

      if (ocorrenciaEditando.latitude != null && ocorrenciaEditando.longitude != null) {
        setCoordenadas({
          latitude: ocorrenciaEditando.latitude,
          longitude: ocorrenciaEditando.longitude,
        });
      } else {
        capturarLocalizacao(true);
      }

      if (ocorrenciaEditando.id && ocorrenciaEditando.temImagem !== false) {
        fonteImagem(ocorrenciaEditando.id, true)
          .then(setImagemExistente)
          .catch(() => {});
      }

      if (ocorrenciaEditando.servico?.id) {
        setServicoId(ocorrenciaEditando.servico.id);
        buscarServico(ocorrenciaEditando.servico.id)
          .then((detalhe) => {
            setServico(detalhe);
            setSecretariaId(detalhe.secretariaId);
          })
          .catch(() => {});
      }

      return;
    }

    capturarLocalizacao(true);
    carregarSecretarias();
  }, [ocorrenciaEditando]);

  async function carregarSecretarias() {
    try {
      setCarregandoCatalogo(true);
      setSecretarias(await listarSecretarias());
    } catch {
      setSecretarias([]);
    } finally {
      setCarregandoCatalogo(false);
      setCatalogoCarregado(true);
    }
  }

  async function escolherSecretaria(valor: string) {
    const id = Number(valor);
    setSecretariaId(id);
    setServicoId(null);
    setServico(null);
    setRespostas({});
    setServicos([]);

    try {
      setCarregandoCatalogo(true);
      setServicos(await listarServicosDaSecretaria(id));
    } catch {
      setServicos([]);
    } finally {
      setCarregandoCatalogo(false);
    }
  }

  async function escolherServico(valor: string) {
    const id = Number(valor);
    setServicoId(id);
    setServico(null);
    setRespostas({});

    try {
      setCarregandoCatalogo(true);
      setServico(await buscarServico(id));
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar o formulário deste serviço.');
    } finally {
      setCarregandoCatalogo(false);
    }
  }

  async function capturarLocalizacao(silencioso = false) {
    try {
      setBuscandoGps(true);

      const permissao = await Location.requestForegroundPermissionsAsync();

      if (!permissao.granted) {
        if (!silencioso) {
          Alert.alert(
            'Localização desativada',
            'Permita o acesso à localização para anexar as coordenadas da ocorrência.',
          );
        }
        return;
      }

      const posicao = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setCoordenadas({
        latitude: posicao.coords.latitude,
        longitude: posicao.coords.longitude,
      });
    } catch {
      if (!silencioso) {
        Alert.alert('GPS indisponível', 'Não foi possível obter sua localização agora.');
      }
    } finally {
      setBuscandoGps(false);
    }
  }

  async function escolherGaleria() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permissao.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso à galeria para anexar uma foto.');
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.35,
      allowsEditing: true,
    });

    if (!resultado.canceled && resultado.assets?.[0]?.base64) {
      setImagemBase64(`data:image/jpeg;base64,${resultado.assets[0].base64}`);
      setImagemExistente(null);
    }
  }

  async function tirarFoto() {
    const permissao = await ImagePicker.requestCameraPermissionsAsync();

    if (!permissao.granted) {
      Alert.alert('Permissão necessária', 'Permita o acesso à câmera para tirar a foto.');
      return;
    }

    const resultado = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.35,
      allowsEditing: true,
    });

    if (!resultado.canceled && resultado.assets?.[0]?.base64) {
      setImagemBase64(`data:image/jpeg;base64,${resultado.assets[0].base64}`);
      setImagemExistente(null);
    }
  }

  function removerFoto() {
    setImagemBase64(null);

    if (ocorrenciaEditando?.id && ocorrenciaEditando.temImagem !== false) {
      fonteImagem(ocorrenciaEditando.id, true)
        .then(setImagemExistente)
        .catch(() => setImagemExistente(null));
    } else {
      setImagemExistente(null);
    }
  }

  function montarRespostas(): Record<string, string> | null {
    const finais: Record<string, string> = {};

    for (const campo of camposPersonalizados) {
      const bruto = (respostas[campo.chave] || '').trim();

      if (!bruto) {
        if (campo.obrigatorio) {
          Alert.alert('Campo obrigatório', `Preencha o campo "${campo.rotulo}".`);
          return null;
        }
        continue;
      }

      if (campo.tipo === 'DATA') {
        const iso = dataParaIso(bruto);

        if (!iso) {
          Alert.alert('Data inválida', `Informe "${campo.rotulo}" no formato DD/MM/AAAA.`);
          return null;
        }

        finais[campo.chave] = iso;
        continue;
      }

      if (campo.tipo === 'TELEFONE') {
        const digitos = bruto.replace(/\D/g, '');

        if (digitos.length < 10 || digitos.length > 11) {
          Alert.alert('Telefone inválido', `Confira o campo "${campo.rotulo}".`);
          return null;
        }
      }

      if (campo.tipo === 'NUMERO' && Number.isNaN(Number(bruto.replace(',', '.')))) {
        Alert.alert('Número inválido', `O campo "${campo.rotulo}" deve ser numérico.`);
        return null;
      }

      if (campo.tipo === 'OPCAO' && !opcoesDoCampo(campo).includes(bruto)) {
        Alert.alert('Opção inválida', `Escolha uma opção para "${campo.rotulo}".`);
        return null;
      }

      finais[campo.chave] = bruto;
    }

    return finais;
  }

  function irParaCompletarCadastro() {
    Alert.alert(
      'Complete seu cadastro',
      'Para registrar uma ocorrência, confirme seus dados pessoais com CPF.',
      [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Completar', onPress: () => navigation?.navigate?.('CompleteRegister') },
      ],
    );
  }

  async function enviar() {
    if (!editando && !servico && !categoria) {
      Alert.alert('Escolha um serviço', 'Selecione o serviço ou a categoria da ocorrência.');
      return;
    }

    if (descricao.trim().length < 5) {
      Alert.alert('Descrição obrigatória', 'Descreva a ocorrência com pelo menos 5 caracteres.');
      return;
    }

    if ((!servico || campoLocalizacao?.obrigatorio) && !rua.trim() && !coordenadas) {
      Alert.alert('Localização obrigatória', 'Informe a rua ou anexe sua localização por GPS.');
      return;
    }

    if (!urgencia) {
      Alert.alert('Urgência obrigatória', 'Selecione o grau de urgência.');
      return;
    }

    const respostasFinais = servico && !editandoServico ? montarRespostas() : {};
    if (respostasFinais == null) return;

    const payload = {
      ...(servico
        ? { servicoId: servico.id, respostas: respostasFinais }
        : { categoria: categoria as CategoriaOcorrencia }),
      descricao: descricao.trim(),
      rua: rua.trim() || undefined,
      bairro: bairro.trim() || undefined,
      referencia: referencia.trim() || undefined,
      latitude: coordenadas?.latitude,
      longitude: coordenadas?.longitude,
      urgencia: urgencia as UrgenciaOcorrencia,
      imagemBase64: imagemBase64 || undefined,
    };

    try {
      setSalvando(true);

      if (ocorrenciaEditando?.id) {
        const atualizada = await atualizarOcorrencia(ocorrenciaEditando.id, payload);
        Alert.alert('Tudo certo', 'Ocorrência atualizada com sucesso.');
        navigation?.replace?.('ReportDetail', { item: atualizada || ocorrenciaEditando });
      } else {
        const criada = await criarOcorrencia(payload);
        // A permissão de notificação só é pedida depois do primeiro pedido.
        void registrarDispositivo();
        navigation?.replace?.('ReportSuccess', { ocorrencia: criada });
      }
    } catch (erro: any) {
      if (erro instanceof ApiError && erro.codigo === 'CADASTRO_INCOMPLETO') {
        irParaCompletarCadastro();
        return;
      }

      Alert.alert('Erro', erro?.message || 'Não foi possível salvar a ocorrência.');
    } finally {
      setSalvando(false);
    }
  }

  function renderCampoPersonalizado(campo: ServicoCampo) {
    const valor = respostas[campo.chave] || '';
    const obrigatorio = campo.obrigatorio ? ' *' : '';

    if (campo.tipo === 'FOTO') {
      return (
        <Text key={campo.chave} maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.ajudaCampo}>
          {campo.rotulo}: anexe a foto no bloco Foto acima.
        </Text>
      );
    }

    if (campo.tipo === 'OPCAO') {
      return (
        <Seletor
          key={campo.chave}
          rotulo={`${campo.rotulo}${obrigatorio}`}
          placeholder="Selecione"
          valor={valor || null}
          opcoes={opcoesDoCampo(campo).map((opcao) => ({ valor: opcao, rotulo: opcao }))}
          aoSelecionar={(opcao) => setRespostas((atual) => ({ ...atual, [campo.chave]: opcao }))}
          ajuda={campo.ajuda || undefined}
        />
      );
    }

    const teclado =
      campo.tipo === 'NUMERO'
        ? 'decimal-pad'
        : campo.tipo === 'TELEFONE'
          ? 'phone-pad'
          : campo.tipo === 'DATA'
            ? 'numeric'
            : 'default';

    return (
      <Campo
        key={campo.chave}
        rotulo={`${campo.rotulo}${obrigatorio}`}
        valor={valor}
        aoMudar={(texto) => {
          const mascarado =
            campo.tipo === 'DATA'
              ? mascaraData(texto)
              : campo.tipo === 'TELEFONE'
                ? mascaraCelular(texto)
                : texto;

          setRespostas((atual) => ({ ...atual, [campo.chave]: mascarado }));
        }}
        placeholder={
          campo.tipo === 'DATA'
            ? 'DD/MM/AAAA'
            : campo.tipo === 'TELEFONE'
              ? '(00) 00000-0000'
              : undefined
        }
        teclado={teclado}
        maxLength={campo.tipo === 'DATA' ? 10 : campo.tipo === 'TELEFONE' ? 15 : undefined}
        multilinha={campo.tipo === 'TEXTO_LONGO'}
        ajuda={campo.ajuda || undefined}
        acessibilidadeLabel={campo.rotulo}
      />
    );
  }

  const preview = imagemBase64 ? { uri: imagemBase64 } : imagemExistente;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <Header
        variante="tela"
        titulo={editando ? 'Editar ocorrência' : 'Nova ocorrência'}
        subtitulo={editando ? 'Atualize os dados do registro' : 'Conte o que está acontecendo na cidade'}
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
          {usuario?.cadastroCompleto === false ? (
            <View style={styles.aviso}>
              <Ionicons name="id-card-outline" size={layout.icone['2']} color={cores.estado.avisoTexto} />
              <View style={styles.avisoConteudo}>
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.avisoTexto}>
                  Complete seu cadastro com CPF antes de registrar a ocorrência.
                </Text>
                <Botao
                  titulo="Completar cadastro"
                  variante="secundario"
                  onPress={() => navigation?.navigate?.('CompleteRegister')}
                />
              </View>
            </View>
          ) : null}

          {!editando ? (
            <View style={styles.secao}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
                Serviço
              </Text>

              <Seletor
                rotulo="Secretaria"
                placeholder={carregandoCatalogo ? 'Carregando...' : 'Selecione a secretaria'}
                valor={secretariaId == null ? null : String(secretariaId)}
                opcoes={secretarias.map((item) => ({
                  valor: String(item.id),
                  rotulo: item.nome,
                }))}
                aoSelecionar={escolherSecretaria}
                ajuda={
                  secretarias.length === 0 && !carregandoCatalogo
                    ? 'A prefeitura ainda não publicou serviços. Registre pela categoria abaixo.'
                    : undefined
                }
              />

              {secretariaId != null ? (
                <Seletor
                  rotulo="Serviço"
                  placeholder={
                    carregandoCatalogo ? 'Carregando...' : 'Selecione o serviço desejado'
                  }
                  valor={servicoId == null ? null : String(servicoId)}
                  opcoes={servicos.map((item) => ({
                    valor: String(item.id),
                    rotulo: item.nome,
                  }))}
                  aoSelecionar={escolherServico}
                  ajuda={
                    servicos.length === 0 && !carregandoCatalogo
                      ? 'Nenhum serviço publicado nesta secretaria. Use a categoria abaixo.'
                      : undefined
                  }
                />
              ) : null}
            </View>
          ) : null}

          {editandoServico && ocorrenciaEditando?.servico ? (
            <View style={styles.servicoCard}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.servicoNome}>
                {ocorrenciaEditando.servico.nome}
              </Text>
              {ocorrenciaEditando.secretaria?.nome ? (
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.servicoMeta}>
                  {ocorrenciaEditando.secretaria.nome}
                </Text>
              ) : null}
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.ajudaCampo}>
                O serviço não pode ser alterado depois do registro. Você pode atualizar a
                descrição, o endereço, a urgência e a foto.
              </Text>
            </View>
          ) : null}

          {servico ? (
            <View style={styles.servicoCard}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.servicoNome}>
                {servico.nome}
              </Text>
              <View style={styles.servicoLinha}>
                <Ionicons name={ICONE.documento} size={layout.icone['1']} color={cores.texto.secundario} />
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.servicoMeta}>
                  {servico.tipoLabel || servico.tipo} · prazo de {servico.prazoDias} dias
                </Text>
              </View>
              {servico.descricao ? (
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.servicoDescricao}>
                  {servico.descricao}
                </Text>
              ) : null}
              {servico.textoAjuda ? (
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.ajudaCampo}>
                  {servico.textoAjuda}
                </Text>
              ) : null}
              {servico.documentos.length > 0 ? (
                <View style={styles.documentos}>
                  <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.documentosTitulo}>
                    Documentos necessários
                  </Text>
                  {servico.documentos.map((documento) => (
                    <Text
                      key={documento.id}
                      maxFontSizeMultiplier={FONTE_MAXIMA}
                      style={styles.documento}
                    >
                      {documento.obrigatorio ? '• Obrigatório: ' : '• '}
                      {documento.nome}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {mostrarCategoria && !editandoServico ? (
            <View style={styles.secao}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
                Categoria
              </Text>

              <View style={styles.grid}>
                {CATEGORIAS.map((item) => {
                  const ativo = categoria === item.api;

                  return (
                    <Pressable
                      key={item.api}
                      onPress={() => setCategoria(item.api)}
                      accessibilityRole="button"
                      accessibilityLabel={`Categoria ${item.rotulo}`}
                      accessibilityState={{ selected: ativo }}
                      style={({ pressed }) => [
                        styles.categoria,
                        ativo ? styles.categoriaAtiva : styles.categoriaInativa,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Ionicons
                        name={item.icone}
                        size={layout.icone['4']}
                        color={ativo ? cores.texto.inverso : cores.marca.azul}
                      />
                      <Text
                        maxFontSizeMultiplier={FONTE_MAXIMA}
                        numberOfLines={2}
                        style={[styles.categoriaTexto, ativo && styles.categoriaTextoAtivo]}
                      >
                        {item.rotulo}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <Campo
            rotulo={campoDescricao?.rotulo || 'Descrição'}
            valor={descricao}
            aoMudar={setDescricao}
            placeholder="Ex.: poste apagado há três dias na esquina da padaria"
            multilinha
            maxLength={2000}
            ajuda={campoDescricao?.ajuda || `${descricao.length}/2000 caracteres`}
            acessibilidadeLabel="Descrição da ocorrência"
          />

          <View style={styles.secao}>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
              {campoLocalizacao?.rotulo || 'Onde aconteceu'}
            </Text>

            <View style={styles.campos}>
              <Campo
                rotulo="Rua ou avenida"
                valor={rua}
                aoMudar={setRua}
                placeholder="Ex.: Rua Maurício de Nassau"
                icone={ICONE.localizacao}
                acessibilidadeLabel="Rua da ocorrência"
              />

              <Campo
                rotulo="Bairro"
                valor={bairro}
                aoMudar={setBairro}
                placeholder="Opcional"
                acessibilidadeLabel="Bairro da ocorrência"
              />

              <Campo
                rotulo="Ponto de referência"
                valor={referencia}
                aoMudar={setReferencia}
                placeholder="Opcional. Ex.: em frente à praça"
                icone={ICONE.referencia}
                acessibilidadeLabel="Ponto de referência"
              />
            </View>
          </View>

          <Pressable
            onPress={() => capturarLocalizacao(false)}
            disabled={buscandoGps}
            accessibilityRole="button"
            accessibilityLabel="Anexar localização por GPS"
            style={({ pressed }) => [styles.gps, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.gpsIcone}>
              <Ionicons name={ICONE.localizacao} size={layout.icone['3']} color={cores.marca.azul} />
            </View>

            <View style={styles.gpsTexto}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.gpsTitulo}>
                {buscandoGps
                  ? 'Buscando sua localização...'
                  : coordenadas
                    ? 'Localização anexada'
                    : 'Anexar minha localização'}
              </Text>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.gpsAjuda}>
                {coordenadas
                  ? `${coordenadas.latitude.toFixed(5)}, ${coordenadas.longitude.toFixed(5)}`
                  : 'Ajuda a equipe a encontrar o problema'}
              </Text>
            </View>

            {buscandoGps ? (
              <Ionicons name={ICONE.atualizar} size={layout.icone['2']} color={cores.texto.secundario} />
            ) : (
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.gpsAcao}>
                {coordenadas ? 'Atualizar' : 'Capturar'}
              </Text>
            )}
          </Pressable>

          {editandoServico && ocorrenciaEditando?.respostas?.length ? (
            <View style={styles.secao}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
                Informações registradas
              </Text>
              <View style={styles.servicoCard}>
                {ocorrenciaEditando.respostas.map((resposta) => (
                  <View key={resposta.chave} style={styles.respostaItem}>
                    <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.respostaRotulo}>
                      {resposta.rotulo}
                    </Text>
                    <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.respostaValor}>
                      {resposta.valor}
                    </Text>
                  </View>
                ))}
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.ajudaCampo}>
                  Estas respostas não podem ser alteradas depois do registro.
                </Text>
              </View>
            </View>
          ) : null}

          {!editandoServico && camposPersonalizados.length > 0 ? (
            <View style={styles.secao}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
                Informações do serviço
              </Text>
              <View style={styles.campos}>
                {camposPersonalizados.map(renderCampoPersonalizado)}
              </View>
            </View>
          ) : null}

          <View style={styles.secao}>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
              Foto
            </Text>

            {preview ? (
              <View style={styles.previewBox}>
                <Image
                  source={preview}
                  style={styles.preview}
                  onError={() => setImagemExistente(null)}
                  accessibilityLabel="Foto anexada à ocorrência"
                />

                {imagemBase64 ? (
                  <Pressable
                    onPress={removerFoto}
                    accessibilityRole="button"
                    accessibilityLabel="Remover foto"
                    style={({ pressed }) => [styles.remover, pressed && { opacity: 0.7 }]}
                  >
                    <Ionicons
                      name={ICONE.excluir}
                      size={layout.icone['2']}
                      color={cores.estado.erroTexto}
                    />
                    <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.removerTexto}>
                      Remover foto
                    </Text>
                  </Pressable>
                ) : (
                  <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.fotoNota}>
                    A foto atual será mantida.
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.fotoBotoes}>
                <Botao
                  titulo="Tirar foto"
                  icone={ICONE.camera}
                  variante="secundario"
                  onPress={tirarFoto}
                  larguraTotal={false}
                  estilo={styles.fotoBotao}
                />
                <Botao
                  titulo="Galeria"
                  icone="images-outline"
                  variante="secundario"
                  onPress={escolherGaleria}
                  larguraTotal={false}
                  estilo={styles.fotoBotao}
                />
              </View>
            )}
          </View>

          <View style={styles.secao}>
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotuloSecao}>
              Grau de urgência
            </Text>

            <View style={styles.urgencias}>
              {URGENCIAS.map((item) => {
                const ativo = urgencia === item.api;

                return (
                  <Pressable
                    key={item.api}
                    onPress={() => setUrgencia(item.api)}
                    accessibilityRole="button"
                    accessibilityLabel={`Urgência ${item.rotulo}`}
                    accessibilityState={{ selected: ativo }}
                    style={({ pressed }) => [
                      styles.urgencia,
                      { borderColor: item.cor },
                      ativo && { backgroundColor: item.cor },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Ionicons
                      name={item.icone}
                      size={layout.icone['3']}
                      color={ativo ? cores.texto.inverso : item.cor}
                    />
                    <Text
                      maxFontSizeMultiplier={FONTE_MAXIMA}
                      style={[styles.urgenciaTexto, { color: ativo ? cores.texto.inverso : item.cor }]}
                    >
                      {item.rotulo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Botao
            titulo={
              salvando
                ? 'Salvando...'
                : editando
                  ? 'Salvar alteração'
                  : 'Enviar ocorrência'
            }
            icone={editando ? ICONE.editar : ICONE.enviar}
            onPress={enviar}
            carregando={salvando}
            estilo={styles.enviar}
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
    paddingHorizontal: espaco['4'],
    paddingTop: espaco['4'],
    paddingBottom: espaco['8'],
    gap: espaco['5'],
  },
  secao: { gap: espaco['2'] },
  rotuloSecao: { ...tipografia.rotulo, color: cores.texto.principal },

  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espaco['2'],
    backgroundColor: cores.estado.avisoFundo,
    borderRadius: raio['3'],
    padding: espaco['3'],
  },
  avisoConteudo: { flex: 1, gap: espaco['2'] },
  avisoTexto: { ...tipografia.corpoPequeno, color: cores.estado.avisoTexto },

  servicoCard: {
    backgroundColor: cores.superficie.base,
    borderRadius: raio['3'],
    borderWidth: 1,
    borderColor: cores.borda.suave,
    padding: espaco['4'],
    gap: espaco['2'],
  },
  servicoNome: { ...tipografia.tituloSecao, color: cores.texto.principal },
  servicoLinha: { flexDirection: 'row', alignItems: 'center', gap: espaco['1'] },
  servicoMeta: { ...tipografia.corpoPequeno, color: cores.texto.secundario, flexShrink: 1 },
  servicoDescricao: { ...tipografia.corpoPequeno, color: cores.texto.principal },
  ajudaCampo: { ...tipografia.corpoPequeno, color: cores.texto.secundario },
  documentos: { gap: espaco['1'], marginTop: espaco['1'] },
  documentosTitulo: { ...tipografia.rotulo, color: cores.texto.principal },
  documento: { ...tipografia.corpoPequeno, color: cores.texto.secundario },
  respostaItem: { gap: 2 },
  respostaRotulo: { ...tipografia.rotulo, color: cores.texto.secundario },
  respostaValor: { ...tipografia.corpoPequeno, color: cores.texto.principal },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espaco['2'],
  },
  categoria: {
    flexBasis: '31%',
    flexGrow: 1,
    minHeight: 92,
    borderRadius: raio['2'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco['1'],
    paddingHorizontal: espaco['2'],
    paddingVertical: espaco['3'],
    borderWidth: 1,
  },
  categoriaInativa: {
    backgroundColor: cores.superficie.suave,
    borderColor: cores.borda.suave,
  },
  categoriaAtiva: {
    backgroundColor: cores.marca.azul,
    borderColor: cores.marca.azul,
  },
  categoriaTexto: {
    ...tipografia.legenda,
    color: cores.texto.principal,
    textAlign: 'center',
  },
  categoriaTextoAtivo: { color: cores.texto.inverso },

  campos: { gap: espaco['3'] },

  gps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco['3'],
    backgroundColor: cores.superficie.azul,
    borderRadius: raio['2'],
    padding: espaco['3'],
  },
  gpsIcone: {
    width: 48,
    height: 48,
    borderRadius: raio.pill,
    backgroundColor: cores.superficie.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTexto: { flex: 1, gap: 2 },
  gpsTitulo: { ...tipografia.corpoForte, color: cores.texto.principal },
  gpsAjuda: { ...tipografia.legendaNormal, color: cores.texto.secundario },
  gpsAcao: { ...tipografia.rotulo, color: cores.marca.azul },

  fotoBotoes: { flexDirection: 'row', gap: espaco['2'] },
  fotoBotao: { flex: 1 },
  previewBox: {
    backgroundColor: cores.superficie.suave,
    borderRadius: raio['2'],
    borderWidth: 1,
    borderColor: cores.borda.suave,
    padding: espaco['2'],
    gap: espaco['2'],
  },
  preview: { width: '100%', height: 180, borderRadius: raio['1'] },
  remover: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco['1'],
  },
  removerTexto: { ...tipografia.rotulo, color: cores.estado.erroTexto },
  fotoNota: {
    ...tipografia.legendaNormal,
    color: cores.texto.secundario,
    textAlign: 'center',
  },

  urgencias: { flexDirection: 'row', gap: espaco['2'] },
  urgencia: {
    flex: 1,
    minHeight: 64,
    borderRadius: raio['2'],
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco['1'],
    backgroundColor: cores.superficie.base,
  },
  urgenciaTexto: { ...tipografia.rotulo },

  enviar: { marginTop: espaco['1'] },
});
