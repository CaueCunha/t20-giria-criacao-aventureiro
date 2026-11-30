/**
 * Classes: PV e PM iniciais e as perícias de classe.
 *
 * O sistema Tormenta20 guarda as perícias da classe só como texto (`system.pericias.inatas`) e o número de
 * escolhas (`system.pericias.numero`). Enquanto o Giria não gravar a estrutura em
 * `flags.giria-t20.criacao.pericias`, o texto é lido aqui.
 */
import { PERICIAS, OFICIO } from "./pericias.mjs";

const semAcento = (s) =>
	String(s ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.trim();

const POR_NOME = new Map(Object.entries(PERICIAS).map(([id, nome]) => [semAcento(nome), id]));
POR_NOME.set("oficio", OFICIO);

/** Sigla de uma perícia pelo nome ("Sobrevivência (Sab)" → "sobr"); `null` se não reconhecer. */
export function siglaPericia(nome) {
	const limpo = semAcento(String(nome).replace(/\(.*?\)/g, ""));
	return POR_NOME.get(limpo) ?? null;
}

const separar = (texto) =>
	texto
		.split(/,|\s+e\s+|(?<=\))\s+(?=\p{Lu})/u)
		.map((s) => s.trim())
		.filter(Boolean);

/**
 * Lê o texto de perícias de uma classe.
 * "Luta (For) ou Pontaria (Des), Fortitude (Con), mais 2 a sua escolha entre Adestramento (Car), ... e Reflexos (Des)."
 * @returns {{fixas: string[], alternativas: string[][], escolhas: string[], numero: number, naoLidas: string[]}}
 */
export function lerPericiasDaClasse(texto = "", numero = 0) {
	const limpo = String(texto)
		.replace(/(\p{L})-\s+(\p{L})/gu, "$1$2") // hifenização do PDF: "Re- flexos"
		.replace(/\s+/g, " ")
		.replace(/\.\s*$/, "");
	const [antes, depois = ""] = limpo.split(/,?\s*mais\s+\d+\s+(?:a|à)\s+sua\s+escolha\s+entre\s+/i);
	const naoLidas = [];
	const fixas = [];
	const alternativas = [];
	for (const parte of antes.split(",").flatMap((p) => p.split(/\s+e\s+(?=\p{Lu})/u))) {
		const opcoes = parte
			.split(/\s+ou\s+/)
			.map((n) => n.trim())
			.filter(Boolean);
		const ids = opcoes.map((n) => siglaPericia(n));
		ids.forEach((id, i) => id || naoLidas.push(opcoes[i]));
		const validos = ids.filter(Boolean);
		if (validos.length > 1) alternativas.push(validos);
		else if (validos.length === 1) fixas.push(validos[0]);
	}
	const escolhas = [];
	for (const n of separar(depois)) {
		const id = siglaPericia(n);
		if (id) escolhas.push(id);
		else naoLidas.push(n);
	}
	return { fixas, alternativas, escolhas: [...new Set(escolhas)], numero: Number(numero) || 0, naoLidas };
}

/** Perícias de uma classe: a estrutura do Giria quando existe, senão o texto do sistema. */
export function periciasDaClasse(sistema = {}, flags = {}) {
	const estruturado = flags?.["giria-t20"]?.criacao?.pericias;
	if (estruturado) return { alternativas: [], escolhas: [], naoLidas: [], ...estruturado };
	return lerPericiasDaClasse(sistema.pericias?.inatas, sistema.pericias?.numero);
}

/**
 * PV e PM no 1º nível. O sistema calcula o máximo sozinho (4 × PV por nível + Con na classe inicial); aqui é só
 * para mostrar na revisão.
 */
export function recursosIniciais(sistema = {}, atributosFinais = {}) {
	const con = Number(atributosFinais.con ?? 0);
	return {
		pv: Math.max(4 * Number(sistema.pvPorNivel ?? 0) + con, 1),
		pm: Number(sistema.pmPorNivel ?? 0)
	};
}
