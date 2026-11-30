/**
 * Atributos: métodos de geração do Livro Básico (p. 17) e de Heróis de Arton (p. 280).
 *
 * Tudo aqui é lógica pura (sem Foundry), testada em tests/atributos.test.mjs. As rolagens entram já feitas
 * (a interface rola com o Roll do Foundry e guarda os dados no rascunho), para que o resultado seja o mesmo
 * em qualquer cliente e possa ser conferido.
 */

export const ATRIBUTOS = ["for", "des", "con", "int", "sab", "car"];

export const NOMES_ATRIBUTOS = {
	for: "Força",
	des: "Destreza",
	con: "Constituição",
	int: "Inteligência",
	sab: "Sabedoria",
	car: "Carisma"
};

/** Tabela 1-1 (custo por pontos). */
export const CUSTO_PONTOS = { "-1": -1, 0: 0, 1: 1, 2: 2, 3: 4, 4: 7 };

/**
 * Métodos. `tipo` diz como a interface monta a tela:
 *  - "pontos": seis campos de -1 a 4, com orçamento;
 *  - "distribuir": uma lista de valores já convertidos para atribuir aos atributos (rolagens e Khalmyr);
 *  - "dados": dados soltos que o jogador põe nos atributos (Valkaria).
 */
export const METODOS = {
	pontos: { nome: "Pontos", fonte: "Tormenta20, p. 17", tipo: "pontos", hda: false },
	rolagem: { nome: "Rolagem (4d6, descarta o menor)", fonte: "Tormenta20, p. 17", tipo: "distribuir", hda: false },
	classica: { nome: "Clássica (3d6)", fonte: "Heróis de Arton, p. 280", tipo: "distribuir", hda: true },
	epica: { nome: "Épica (3d6, descarta o menor, +6)", fonte: "Heróis de Arton, p. 280", tipo: "distribuir", hda: true },
	valkaria: { nome: "Valkaria (7d6 sobre base 8)", fonte: "Heróis de Arton, p. 281", tipo: "dados", hda: true },
	khalmyr: { nome: "Khalmyr (3, 3, 2, 1, 0, –1)", fonte: "Heróis de Arton, p. 281", tipo: "distribuir", hda: true },
	nimb: { nome: "Nimb (7d20, descarta o menor)", fonte: "Heróis de Arton, p. 281", tipo: "distribuir", hda: true }
};

export const VALORES_KHALMYR = [3, 3, 2, 1, 0, -1];

/** Converte o total de uma rolagem em atributo (Tabela 1-1). Com `nimb`, usa as faixas extras do método Nimb. */
export function converter(total, { nimb = false } = {}) {
	if (nimb) {
		if (total <= 3) return -3;
		if (total === 20) return 5;
		if (total >= 18) return 4;
	}
	if (total <= 7) return -2;
	if (total <= 9) return -1;
	if (total <= 11) return 0;
	if (total <= 13) return 1;
	if (total <= 15) return 2;
	if (total <= 17) return 3;
	return 4;
}

/** Custo em pontos de um conjunto de valores; `null` se algum valor estiver fora da tabela. */
export function custoPontos(valores) {
	let total = 0;
	for (const a of ATRIBUTOS) {
		const custo = CUSTO_PONTOS[String(valores?.[a] ?? 0)];
		if (custo === undefined) return null;
		total += custo;
	}
	return total;
}

const soma = (xs) => xs.reduce((a, b) => a + b, 0);
const semMenor = (xs) => {
	const copia = [...xs];
	copia.splice(copia.indexOf(Math.min(...copia)), 1);
	return copia;
};

/**
 * Quantos dados e de quantos lados cada método rola de uma vez. A interface rola isso e passa os resultados
 * para `valoresRolados`.
 * @returns {{grupos: number, dados: number, lados: number} | null}
 */
export function rolagemDoMetodo(metodo) {
	switch (metodo) {
		case "rolagem":
			return { grupos: 6, dados: 4, lados: 6 };
		case "classica":
		case "epica":
			return { grupos: 6, dados: 3, lados: 6 };
		case "valkaria":
			return { grupos: 1, dados: 7, lados: 6 };
		case "nimb":
			return { grupos: 1, dados: 7, lados: 20 };
		default:
			return null;
	}
}

/**
 * Valores convertidos a partir dos dados rolados.
 * @param {string} metodo
 * @param {number[][]} grupos  um array de dados por grupo, como `rolagemDoMetodo` pediu
 * @returns {number[]}  seis valores para distribuir (Valkaria devolve os dados crus: veja `valoresValkaria`)
 */
export function valoresRolados(metodo, grupos) {
	switch (metodo) {
		case "rolagem":
			return grupos.map((g) => converter(soma(semMenor(g))));
		case "classica":
			return grupos.map((g) => converter(soma(g)));
		case "epica":
			// "Como a rolagem padrão, mas rolando 3d6+6 menos o menor": os dois maiores de 3d6, mais 6 (8 a 18).
			return grupos.map((g) => converter(soma(semMenor(g)) + 6));
		case "nimb":
			return semMenor(grupos[0]).map((v) => converter(v, { nimb: true }));
		case "khalmyr":
			return [...VALORES_KHALMYR];
		default:
			return [];
	}
}

/**
 * Rolagem padrão: "caso seus atributos não somem pelo menos 6, role novamente o menor valor". Diz qual grupo
 * rolar de novo, ou -1 se a soma já basta.
 */
export function grupoParaRerrolar(metodo, valores) {
	if (metodo !== "rolagem" || valores.length !== 6 || soma(valores) >= 6) return -1;
	return valores.indexOf(Math.min(...valores));
}

/**
 * Valkaria: cada atributo começa em 8 e recebe dados inteiros; o total é convertido (máximo 4).
 * @param {number[]} dados  os 7 resultados
 * @param {Record<string, number[]>} destino  atributo → índices dos dados postos nele
 */
export function valoresValkaria(dados, destino) {
	const usados = new Set();
	const erros = [];
	const base = {};
	for (const a of ATRIBUTOS) {
		const idx = destino?.[a] ?? [];
		let total = 8;
		for (const i of idx) {
			if (usados.has(i)) erros.push(`O dado ${i + 1} foi usado duas vezes.`);
			usados.add(i);
			total += dados[i] ?? 0;
		}
		base[a] = converter(total);
	}
	return { base, erros, sobrando: dados.map((_d, i) => i).filter((i) => !usados.has(i)) };
}

/**
 * Atributos-base a partir do estado da etapa.
 * @param {object} estado
 * @param {string} estado.metodo
 * @param {Record<string, number>} [estado.pontos]       método pontos
 * @param {number} [estado.orcamento]                     pontos disponíveis (10; 5 ou 15 com Pontos Variados)
 * @param {number[]} [estado.valores]                     métodos de distribuir
 * @param {Record<string, number>} [estado.atribuicao]    atributo → índice em `valores`
 * @param {number[]} [estado.dados]                       Valkaria
 * @param {Record<string, number[]>} [estado.destino]     Valkaria
 * @returns {{base: Record<string, number>, erros: string[], avisos: string[], resto?: number}}
 */
export function calcularBase(estado = {}) {
	const metodo = estado.metodo ?? "pontos";
	const base = Object.fromEntries(ATRIBUTOS.map((a) => [a, 0]));
	const erros = [];
	const avisos = [];
	const info = METODOS[metodo];
	if (!info) return { base, erros: [`Método desconhecido: ${metodo}.`], avisos };

	if (info.tipo === "pontos") {
		const orcamento = estado.orcamento ?? 10;
		for (const a of ATRIBUTOS) {
			const v = Number(estado.pontos?.[a] ?? 0);
			if (!(String(v) in CUSTO_PONTOS)) erros.push(`${NOMES_ATRIBUTOS[a]} precisa ficar entre –1 e 4.`);
			base[a] = v;
		}
		const custo = custoPontos(base);
		const resto = custo === null ? null : orcamento - custo;
		if (resto !== null && resto < 0) erros.push(`Você gastou ${custo} pontos de ${orcamento}.`);
		if (resto > 0) avisos.push(`Ainda sobram ${resto} ponto(s).`);
		return { base, erros, avisos, resto };
	}

	if (info.tipo === "dados") {
		if (!estado.dados?.length) return { base, erros: ["Role os dados."], avisos };
		const r = valoresValkaria(estado.dados, estado.destino);
		erros.push(...r.erros);
		if (r.sobrando.length) avisos.push(`${r.sobrando.length} dado(s) sem atributo.`);
		return { base: r.base, erros, avisos };
	}

	const valores = metodo === "khalmyr" ? VALORES_KHALMYR : estado.valores ?? [];
	if (valores.length !== 6) return { base, erros: ["Role os valores."], avisos };
	const usados = new Set();
	for (const a of ATRIBUTOS) {
		const i = estado.atribuicao?.[a];
		if (i === undefined || i === null || i === "" || valores[i] === undefined) {
			erros.push(`Escolha um valor para ${NOMES_ATRIBUTOS[a]}.`);
			continue;
		}
		if (usados.has(Number(i))) erros.push(`O mesmo valor foi usado em mais de um atributo.`);
		usados.add(Number(i));
		base[a] = valores[i];
	}
	return { base, erros: [...new Set(erros)], avisos };
}
