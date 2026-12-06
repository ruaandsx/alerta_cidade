import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import Campo from './Campo';
import Seletor from './Seletor';
import { FONTE_MAXIMA, cores, espaco, layout, raio, tipografia } from '../theme/tokens';
import { ICONE } from '../theme/icones';
import {
  documentoPorTipo,
  type Dominios,
} from '../services/dominiosService';
import { mascaraCelular, mascaraCpf, mascaraData } from '../utils/formularios';

export type ValoresCpf = {
  cpf: string;
  celular: string;
  dataNascimento: string;
  genero: string | null;
  bairroId: number | null;
  naoMorador: boolean;
  aceitouTermos: boolean;
  aceitouPrivacidade: boolean;
};

export const VALORES_CPF_INICIAIS: ValoresCpf = {
  cpf: '',
  celular: '',
  dataNascimento: '',
  genero: null,
  bairroId: null,
  naoMorador: false,
  aceitouTermos: false,
  aceitouPrivacidade: false,
};

export type ErrosCpf = Partial<Record<keyof ValoresCpf, string>>;

type Props = {
  valores: ValoresCpf;
  aoMudar: (parcial: Partial<ValoresCpf>) => void;
  dominios: Dominios | null;
  erros?: ErrosCpf;
};

function CaixaAceite({
  marcado,
  aoMarcar,
  rotulo,
  erro,
}: {
  marcado: boolean;
  aoMarcar: () => void;
  rotulo: string;
  erro?: string;
}) {
  return (
    <View style={styles.aceiteBloco}>
      <Pressable
        onPress={aoMarcar}
        accessibilityRole="checkbox"
        accessibilityLabel={rotulo}
        accessibilityState={{ checked: marcado }}
        style={({ pressed }) => [styles.aceiteLinha, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.caixa, marcado && styles.caixaMarcada]}>
          {marcado ? (
            <Ionicons name="checkmark" size={layout.icone['2']} color={cores.texto.inverso} />
          ) : null}
        </View>
        <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.aceiteTexto}>
          {rotulo}
        </Text>
      </Pressable>
      {erro ? (
        <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.erro}>
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

function abrirDocumento(url?: string) {
  if (!url) return;
  Linking.openURL(url).catch(() => {});
}

/**
 * Bloco de dados pessoais do cadastro com CPF.
 *
 * É usado tanto na criação de conta quanto na tela de completar cadastro das
 * contas antigas. O componente só apresenta os campos; a validação e o envio
 * ficam na tela que o utiliza.
 */
export default function FormularioCpf({ valores, aoMudar, dominios, erros = {} }: Props) {
  const termos = documentoPorTipo(dominios, 'TERMOS_DE_USO');
  const privacidade = documentoPorTipo(dominios, 'POLITICA_DE_PRIVACIDADE');
  const bairros = dominios?.bairros ?? [];
  const generos = (dominios?.generos ?? []).map((genero) => ({
    valor: genero.valor,
    rotulo: genero.label,
  }));
  const idadeMinima = dominios?.idadeMinima ?? 18;

  return (
    <View style={styles.bloco}>
      <Campo
        rotulo="CPF"
        valor={valores.cpf}
        aoMudar={(texto) => aoMudar({ cpf: mascaraCpf(texto) })}
        placeholder="000.000.000-00"
        teclado="numeric"
        maxLength={14}
        icone={ICONE.dados}
        erro={erros.cpf}
        ajuda={erros.cpf ? undefined : 'Usado para evitar cadastros duplicados. Não aparece em listas públicas.'}
        acessibilidadeLabel="Campo de CPF"
      />

      <Campo
        rotulo="Celular"
        valor={valores.celular}
        aoMudar={(texto) => aoMudar({ celular: mascaraCelular(texto) })}
        placeholder="(00) 00000-0000"
        teclado="phone-pad"
        maxLength={15}
        icone={ICONE.telefone}
        erro={erros.celular}
        acessibilidadeLabel="Campo de celular"
      />

      <Campo
        rotulo="Data de nascimento"
        valor={valores.dataNascimento}
        aoMudar={(texto) => aoMudar({ dataNascimento: mascaraData(texto) })}
        placeholder="DD/MM/AAAA"
        teclado="numeric"
        maxLength={10}
        icone="calendar-outline"
        erro={erros.dataNascimento}
        ajuda={erros.dataNascimento ? undefined : `É necessário ter pelo menos ${idadeMinima} anos.`}
        acessibilidadeLabel="Campo de data de nascimento"
      />

      <Seletor
        rotulo="Gênero"
        placeholder="Selecione"
        valor={valores.genero}
        opcoes={generos}
        aoSelecionar={(genero) => aoMudar({ genero })}
        erro={erros.genero}
        acessibilidadeLabel="Seletor de gênero"
      />

      <View style={styles.moradorBloco}>
        <Pressable
          onPress={() => aoMudar({ naoMorador: !valores.naoMorador, bairroId: null })}
          accessibilityRole="checkbox"
          accessibilityLabel="Não sou morador da cidade"
          accessibilityState={{ checked: valores.naoMorador }}
          style={({ pressed }) => [styles.aceiteLinha, pressed && { opacity: 0.8 }]}
        >
          <View style={[styles.caixa, valores.naoMorador && styles.caixaMarcada]}>
            {valores.naoMorador ? (
              <Ionicons name="checkmark" size={layout.icone['2']} color={cores.texto.inverso} />
            ) : null}
          </View>
          <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.aceiteTexto}>
            Não sou morador da cidade
          </Text>
        </Pressable>

        <Seletor
          rotulo="Bairro"
          placeholder={valores.naoMorador ? 'Não se aplica' : 'Selecione seu bairro'}
          valor={valores.bairroId == null ? null : String(valores.bairroId)}
          opcoes={bairros.map((bairro) => ({
            valor: String(bairro.id),
            rotulo: bairro.nome,
          }))}
          aoSelecionar={(bairroId) => aoMudar({ bairroId: Number(bairroId) })}
          desabilitado={valores.naoMorador}
          erro={erros.bairroId}
          ajuda={
            valores.naoMorador
              ? 'Quem não é morador não informa bairro.'
              : bairros.length === 0
                ? 'A prefeitura ainda não cadastrou bairros; o campo fica opcional.'
                : undefined
          }
          acessibilidadeLabel="Seletor de bairro"
        />
      </View>

      <View style={styles.aceites}>
        <CaixaAceite
          marcado={valores.aceitouTermos}
          aoMarcar={() => aoMudar({ aceitouTermos: !valores.aceitouTermos })}
          rotulo="Li e aceito os Termos de uso"
          erro={erros.aceitouTermos}
        />
        {termos?.url ? (
          <Pressable
            onPress={() => abrirDocumento(termos.url)}
            accessibilityRole="link"
            accessibilityLabel="Abrir Termos de uso"
            style={styles.linkLinha}
          >
            <Ionicons name={ICONE.documento} size={layout.icone['1']} color={cores.marca.azul} />
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.link}>
              Abrir Termos de uso (versão {termos.versao})
            </Text>
          </Pressable>
        ) : null}

        <CaixaAceite
          marcado={valores.aceitouPrivacidade}
          aoMarcar={() => aoMudar({ aceitouPrivacidade: !valores.aceitouPrivacidade })}
          rotulo="Li e aceito a Política de privacidade"
          erro={erros.aceitouPrivacidade}
        />
        {privacidade?.url ? (
          <Pressable
            onPress={() => abrirDocumento(privacidade.url)}
            accessibilityRole="link"
            accessibilityLabel="Abrir Política de privacidade"
            style={styles.linkLinha}
          >
            <Ionicons name={ICONE.documento} size={layout.icone['1']} color={cores.marca.azul} />
            <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.link}>
              Abrir Política de privacidade (versão {privacidade.versao})
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: espaco['4'] },
  moradorBloco: { gap: espaco['3'] },
  aceites: { gap: espaco['3'] },
  aceiteBloco: { gap: espaco['1'] },
  aceiteLinha: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco['3'],
  },
  caixa: {
    width: 24,
    height: 24,
    borderRadius: raio['1'],
    borderWidth: 2,
    borderColor: cores.borda.forte,
    backgroundColor: cores.superficie.base,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  caixaMarcada: {
    backgroundColor: cores.marca.azul,
    borderColor: cores.marca.azul,
  },
  aceiteTexto: { ...tipografia.corpoPequeno, color: cores.texto.principal, flex: 1 },
  linkLinha: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco['1'],
    marginLeft: 36,
  },
  link: { ...tipografia.corpoPequeno, color: cores.marca.azul, flexShrink: 1 },
  erro: { ...tipografia.corpoPequeno, color: cores.estado.erroTexto },
});
