/**
 * Catálogo: raças e classes dos compêndios do Giria T20 (e, se o mestre liberar, dos outros livros e do Giria
 * Dragão Brasil). Lê só o índice dos compêndios; o documento inteiro é carregado ao concluir.
 */
import { resumoRaca, textoModificadores } from "./regras/racas.mjs";

export const GIRIA = "giria-t20";
const MODULOS = [GIRIA, "giria-dbs"];
/** Livros da versão 1: Livro Básico e Heróis de Arton. */
const LIVROS_V1 = ["livro-basico", "herois-de-arton"];

const CAMPOS = [
	"system.atributos",
	"system.atributosDinamicos",
	"system.pvPorNivel",
	"system.pmPorNivel",
	"system.pericias",
	"system.description.value",
	"system.source",
	`flags.${GIRIA}.fonte`,
	`flags.${GIRIA}.criacao`
];

const ORDEM = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");

/**
 * @param {{outrosLivros?: boolean}} opcoes
 * @returns {Promise<{racas: object[], classes: object[], livros: string[]}>}
 */
export async function carregarCatalogo({ outrosLivros = false } = {}) {
	const racas = [];
	const classes = [];
	const livros = [];
	for (const pack of game.packs) {
		const { packageName, name, label } = pack.metadata;
		if (pack.documentName !== "Item" || !MODULOS.includes(packageName)) continue;
		if (!outrosLivros && !(packageName === GIRIA && LIVROS_V1.includes(name))) continue;
		if (!pack.visible && !game.user.isGM) continue;
		const indice = await pack.getIndex({ fields: CAMPOS });
		let usado = false;
		for (const e of indice) {
			if (e.type !== "race" && e.type !== "classe") continue;
			usado = true;
			const base = {
				uuid: e.uuid,
				nome: e.name,
				img: e.img,
				livro: label,
				fonte: e.system?.source || fonteGiria(e),
				descricao: e.system?.description?.value ?? "",
				system: e.system ?? {},
				flags: e.flags ?? {}
			};
			if (e.type === "race") {
				const resumo = resumoRaca(e.system, e.flags);
				racas.push({ ...base, resumo, modificadores: textoModificadores(resumo.fixos), dinamico: resumo.permitidos.length ? resumo.descricaoDinamica : "" });
			} else classes.push(base);
		}
		if (usado) livros.push(label);
	}
	return { racas: racas.sort(ORDEM), classes: classes.sort(ORDEM), livros };
}

function fonteGiria(e) {
	const f = e.flags?.[GIRIA]?.fonte;
	return f ? `${f.livro}, p. ${f.pagina}` : "";
}

/** Agrupa por livro, na ordem em que os livros aparecem. */
export function porLivro(lista, selecionado) {
	const grupos = new Map();
	for (const item of lista) {
		if (!grupos.has(item.livro)) grupos.set(item.livro, []);
		grupos.get(item.livro).push({ ...item, selecionado: item.uuid === selecionado });
	}
	return [...grupos].map(([livro, itens]) => ({ livro, itens }));
}
