import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { FONTE_MAXIMA, cores, espaco, layout, raio, estados, tipografia } from '../theme/tokens';
import { ICONE } from '../theme/icones';

export type OpcaoSeletor = {
  valor: string;
  rotulo: string;
};

type Props = {
  rotulo: string;
  placeholder: string;
  valor?: string | null;
  opcoes: OpcaoSeletor[];
  aoSelecionar: (valor: string) => void;
  ajuda?: string;
  erro?: string;
  desabilitado?: boolean;
  acessibilidadeLabel?: string;
};

/**
 * Campo de seleção com rótulo sempre visível e lista em modal.
 * Usado no cadastro (gênero, bairro) e no formulário do serviço (opções).
 */
export default function Seletor({
  rotulo,
  placeholder,
  valor,
  opcoes,
  aoSelecionar,
  ajuda,
  erro,
  desabilitado = false,
  acessibilidadeLabel,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const selecionada = opcoes.find((opcao) => opcao.valor === valor);

  function escolher(opcao: OpcaoSeletor) {
    aoSelecionar(opcao.valor);
    setAberto(false);
  }

  return (
    <View style={styles.bloco}>
      <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.rotulo}>
        {rotulo}
      </Text>

      <Pressable
        onPress={desabilitado ? undefined : () => setAberto(true)}
        disabled={desabilitado}
        accessibilityRole="button"
        accessibilityLabel={acessibilidadeLabel || rotulo}
        accessibilityState={{ disabled: desabilitado, expanded: aberto }}
        style={({ pressed }) => [
          styles.campo,
          erro && styles.campoErro,
          desabilitado && styles.campoDesabilitado,
          pressed && !desabilitado && { opacity: 0.8 },
        ]}
      >
        <Text
          maxFontSizeMultiplier={FONTE_MAXIMA}
          numberOfLines={1}
          style={[
            styles.valor,
            !selecionada && styles.placeholder,
            desabilitado && styles.valorDesabilitado,
          ]}
        >
          {selecionada ? selecionada.rotulo : placeholder}
        </Text>
        <Ionicons
          name="chevron-down"
          size={layout.icone['2']}
          color={desabilitado ? cores.estado.desabilitadoTexto : cores.texto.secundario}
        />
      </Pressable>

      {erro ? (
        <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.erro}>
          {erro}
        </Text>
      ) : ajuda ? (
        <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.ajuda}>
          {ajuda}
        </Text>
      ) : null}

      <Modal
        visible={aberto}
        transparent
        animationType="fade"
        onRequestClose={() => setAberto(false)}
      >
        <View style={styles.fundoModal}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setAberto(false)}
            accessibilityRole="button"
            accessibilityLabel="Fechar lista"
          />

          <View style={styles.modal}>
            <View style={styles.modalTopo}>
              <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.modalTitulo}>
                {rotulo}
              </Text>
              <Pressable
                onPress={() => setAberto(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                hitSlop={8}
                style={styles.fechar}
              >
                <Ionicons name={ICONE.fechar} size={layout.icone['3']} color={cores.texto.secundario} />
              </Pressable>
            </View>

            <ScrollView style={styles.lista} keyboardShouldPersistTaps="handled">
              {opcoes.length === 0 ? (
                <Text maxFontSizeMultiplier={FONTE_MAXIMA} style={styles.vazio}>
                  Nenhuma opção disponível.
                </Text>
              ) : (
                opcoes.map((opcao) => {
                  const ativa = opcao.valor === valor;

                  return (
                    <Pressable
                      key={opcao.valor}
                      onPress={() => escolher(opcao)}
                      accessibilityRole="button"
                      accessibilityLabel={opcao.rotulo}
                      accessibilityState={{ selected: ativa }}
                      style={({ pressed }) => [
                        styles.item,
                        ativa && styles.itemAtivo,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={FONTE_MAXIMA}
                        style={[styles.itemTexto, ativa && styles.itemTextoAtivo]}
                      >
                        {opcao.rotulo}
                      </Text>
                      {ativa ? (
                        <Ionicons
                          name="checkmark"
                          size={layout.icone['2']}
                          color={cores.marca.azul}
                        />
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco: { gap: espaco['2'] },
  rotulo: { ...tipografia.rotulo, color: cores.texto.principal },
  campo: {
    minHeight: layout.campoAltura,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco['2'],
    borderWidth: estados.bordaPadrao,
    borderRadius: raio['2'],
    paddingHorizontal: espaco['3'],
    backgroundColor: cores.superficie.base,
    borderColor: cores.borda.forte,
  },
  campoErro: { borderColor: cores.estado.erroBorda },
  campoDesabilitado: {
    backgroundColor: cores.estado.desabilitadoFundo,
    borderColor: cores.estado.desabilitadoBorda,
  },
  valor: { ...tipografia.corpo, color: cores.texto.principal, flex: 1 },
  placeholder: { color: cores.texto.placeholder },
  valorDesabilitado: { color: cores.estado.desabilitadoTexto },
  ajuda: { ...tipografia.corpoPequeno, color: cores.texto.secundario },
  erro: { ...tipografia.corpoPequeno, color: cores.estado.erroTexto },

  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: espaco['5'],
  },
  modal: {
    maxHeight: '75%',
    backgroundColor: cores.superficie.base,
    borderRadius: raio['4'],
    borderWidth: 1,
    borderColor: cores.borda.suave,
    padding: espaco['4'],
    gap: espaco['3'],
  },
  modalTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaco['2'],
  },
  modalTitulo: { ...tipografia.tituloSecao, color: cores.texto.principal, flex: 1 },
  fechar: {
    width: 40,
    height: 40,
    borderRadius: raio.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lista: { flexGrow: 0 },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espaco['2'],
    borderRadius: raio['2'],
    paddingHorizontal: espaco['3'],
    paddingVertical: espaco['2'],
  },
  itemAtivo: { backgroundColor: cores.superficie.azul },
  itemTexto: { ...tipografia.corpo, color: cores.texto.principal, flex: 1 },
  itemTextoAtivo: { ...tipografia.corpoForte, color: cores.marca.azulEscuro },
  vazio: { ...tipografia.corpoPequeno, color: cores.texto.secundario, padding: espaco['3'] },
});
