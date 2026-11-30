/**
 * Raças: modificadores de atributo fixos e à escolha (Livro Básico cap. 1, Heróis de Arton) e a regra opcional
 * Raças Abertas (Heróis de Arton, p. 281; no sistema Tormenta20 é a configuração `openRaces`).
 *
 * Lógica pura. A raça chega como os dados do item (`system.atributos`, `system.atributosDinamicos`).
 */
import { ATRIBUTOS, NOMES_ATRIBUTOS } from "./atributos.mjs";

const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, "três": 3, tres: 3, quatro: 4 };

/**
 * Lê a descrição dos atributos dinâmicos ("+1 em três atributos diferentes", "+2 em um atributo ou +1 em dois
 * atributos") e devolve as alternativas. Vazio quando a raça não tem atributos à escolha.
 * Se o item trouxer `flags.giria-t20.criacao.atributos` (estrutura gravada no Giria), use-a no lugar.
 * @returns {{bonus: number, qtd: number}[]}
 */
export function alternativasDinamicas(descricao = "") {
	const re = /\+(\d)\s+em\s+(um|uma|dois|duas|três|tres|quatro|outro)\s+atributos?/gi;
	const alternativas = [];
	for (const m of descricao.matchAll(re)) {
		const qtd = m[2].toLowerCase() === "outro" ? 1 : NUMEROS[m[2].toLowerCase()];
		alternativas.push({ bonus: Number(m[1]), qtd });
	}
	return alternativas;
}

/** Resumo de uma raça para a interface. */
export function resumoRaca(sistema = {}, flags = {}) {
	const fixos = Object.fromEntries(Object.entries(sistema.atributos ?? {}).filter(([, v]) => v));
	const permitidos = [...(sistema.atributosDinamicos?.value ?? [])];
	const estruturado = flags?.["giria-t20"]?.criacao?.atributos;
	const alternativas = estruturado?.alternativas ?? (permitidos.length ? alternativasDinamicas(sistema.atributosDinamicos?.description) : []);
	return { fixos, permitidos, alternativas, descricaoDinamica: sistema.atributosDinamicos?.description ?? "" };
}

/** Texto curto dos modificadores ("For +2, Con +1, Car –1"). */
export function textoModificadores(mods) {
	return ATRIBUTOS.filter((a) => mods?.[a])
		.map((a) => `${a[0].toUpperCase()}${a.slice(1)} ${mods[a] > 0 ? "+" : "–"}${Math.abs(mods[a])}`)
		.join(", ");
}

/** Valores que a raça distribui com Raças Abertas: os fixos e os bônus à escolha (a primeira alternativa). */
export function valoresAbertos(resumo) {
	const valores = Object.values(resumo.fixos);
	const alt = resumo.alternativas[0];
	if (alt) for (let i = 0; i < alt.qtd; i++) valores.push(alt.bonus);
	return valores.sort((a, b) => b - a);
}

/**
 * Modificadores raciais finais.
 * @param {object} resumo        de `resumoRaca`
 * @param {object} escolha
 * @param {number} [escolha.alternativa]           índice em `resumo.alternativas`
 * @param {string[]} [escolha.atributos]           atributos que recebem o bônus à escolha
 * @param {Record<string, number>} [escolha.abertos]  Raças Abertas: índice em `valoresAbertos` → atributo
 * @param {boolean} [abertas]
 * @returns {{mods: Record<string, number>, erros: string[]}}
 */
export function modificadoresRaciais(resumo, escolha = {}, { abertas = false } = {}) {
	const mods = Object.fromEntries(ATRIBUTOS.map((a) => [a, 0]));
	const erros = [];

	if (abertas) {
		const valores = valoresAbertos(resumo);
		const usados = new Set();
		valores.forEach((v, i) => {
			const a = escolha.abertos?.[i];
			if (!a) return erros.push(`Escolha o atributo do modificador ${v > 0 ? "+" : "–"}${Math.abs(v)}.`);
			if (usados.has(a)) return erros.push("Raças abertas: só um modificador por atributo.");
			usados.add(a);
			mods[a] += v;
		});
		return { mods, erros: [...new Set(erros)] };
	}

	for (const [a, v] of Object.entries(resumo.fixos)) mods[a] += v;
	if (!resumo.alternativas.length) return { mods, erros };

	const alt = resumo.alternativas[escolha.alternativa ?? 0];
	if (!alt) return { mods, erros: ["Escolha como distribuir os atributos da raça."] };
	const escolhidos = [...new Set(escolha.atributos ?? [])];
	if (escolhidos.length !== alt.qtd) erros.push(`Escolha ${alt.qtd} atributo(s) para o +${alt.bonus} da raça.`);
	for (const a of escolhidos) {
		if (!resumo.permitidos.includes(a)) {
			erros.push(`${NOMES_ATRIBUTOS[a] ?? a} não pode receber o bônus desta raça.`);
			continue;
		}
		mods[a] += alt.bonus;
	}
	return { mods, erros };
}
