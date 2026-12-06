/**
 * Máscaras e validações usadas no cadastro.
 *
 * O CPF é conferido aqui só para dar retorno rápido ao cidadão; a validação
 * definitiva e a cifra acontecem no backend. Nenhum dado sensível é guardado
 * no aparelho além do que o usuário digitou no formulário.
 */

export function somenteDigitos(valor: string): string {
  return (valor || '').replace(/\D/g, '');
}

export function mascaraCpf(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 11);

  return digitos
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
}

export function mascaraCelular(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 11);

  if (digitos.length <= 10) {
    return digitos
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/^\((\d{2})\) (\d{4})(\d)/, '($1) $2-$3');
  }

  return digitos
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/^\((\d{2})\) (\d{5})(\d)/, '($1) $2-$3');
}

export function mascaraData(valor: string): string {
  const digitos = somenteDigitos(valor).slice(0, 8);

  return digitos
    .replace(/^(\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
}

/** DD/MM/AAAA → AAAA-MM-DD, ou null quando a data não existe. */
export function dataParaIso(valor: string): string | null {
  const digitos = somenteDigitos(valor);

  if (digitos.length !== 8) return null;

  const dia = Number(digitos.slice(0, 2));
  const mes = Number(digitos.slice(2, 4));
  const ano = Number(digitos.slice(4, 8));
  const data = new Date(Date.UTC(ano, mes - 1, dia));

  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    return null;
  }

  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Idade completa em anos na data de hoje. */
export function idadeEmAnos(dataIso: string): number | null {
  const partes = dataIso.split('-').map(Number);

  if (partes.length !== 3 || partes.some((item) => Number.isNaN(item))) return null;

  const [ano, mes, dia] = partes;
  const hoje = new Date();
  let idade = hoje.getFullYear() - ano;

  const aindaNaoFezAniversario =
    hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia);

  if (aindaNaoFezAniversario) idade -= 1;

  return idade;
}

/** Validação dos dois dígitos verificadores do CPF. */
export function cpfValido(valor: string): boolean {
  const cpf = somenteDigitos(valor);

  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  const calcularDigito = (ate: number): number => {
    let soma = 0;

    for (let i = 0; i < ate; i++) {
      soma += Number(cpf[i]) * (ate + 1 - i);
    }

    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return calcularDigito(9) === Number(cpf[9]) && calcularDigito(10) === Number(cpf[10]);
}
