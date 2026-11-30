/**
 * Rascunho do personagem: o estado de todas as etapas, avaliado de uma vez. Nada vai para a ficha antes do
 * "Concluir" (decisão do projeto: cancelar não deixa lixo no mundo).
 *
 * Lógica pura: os documentos de raça e classe entram como objetos simples (`item.toObject()`).
 */
import { ATRIBUTOS, calcularBase } from "./atributos.mjs";
import { modificadoresRaciais, resumoRaca } from "./racas.mjs";
import { recursosIniciais } from "./classes.mjs";

export const MODULE_ID = "giria-criacao-aventureiro";

/** Etapas da versão 1, na ordem do livro. */
export const ETAPAS = [
	{ id: "regras", nome: "Regras da mesa" },
	{ id: "atributos", nome: "Atributos" },
	{ id: "raca", nome: "Raça" },
	{ id: "classe", nome: "Classe" },
	{ id: "revisao", nome: "Revisão" }
];

export function rascunhoVazio() {
	return {
		versao: 1,
		nome: "",
		atributos: { metodo: "pontos", pontos: Object.fromEntries(ATRIBUTOS.map((a) => [a, 0])) },
		raca: { uuid: null, alternativa: 0, atributos: [], abertos: {} },
		classe: { uuid: null }
	};
}

/**
 * Avalia o rascunho inteiro.
 * @param {object} rascunho
 * @param {{raca?: object, classe?: object}} docs   dados dos itens escolhidos
 * @param {{abertas?: boolean, orcamento?: number, metodos?: string[]}} regras
 */
export function avaliar(rascunho, docs = {}, regras = {}) {
	const etapas = {};
	const estadoAtr = { orcamento: regras.orcamento ?? 10, ...rascunho.atributos };
	const atr = calcularBase(estadoAtr);
	if (regras.metodos && !regras.metodos.includes(estadoAtr.metodo)) atr.erros.unshift("Este método não está liberado nesta mesa.");
	etapas.atributos = { erros: atr.erros, avisos: atr.avisos, resto: atr.resto };

	let racial = Object.fromEntries(ATRIBUTOS.map((a) => [a, 0]));
	let resumo = null;
	if (!docs.raca) etapas.raca = { erros: ["Escolha uma raça."], avisos: [] };
	else {
		resumo = resumoRaca(docs.raca.system, docs.raca.flags);
		const r = modificadoresRaciais(resumo, rascunho.raca, { abertas: !!regras.abertas });
		racial = r.mods;
		etapas.raca = { erros: r.erros, avisos: [] };
	}

	const finais = Object.fromEntries(ATRIBUTOS.map((a) => [a, atr.base[a] + racial[a]]));
	const avisosFinais = ATRIBUTOS.filter((a) => finais[a] < -5).map((a) => `${a} abaixo de –5.`);
	if (avisosFinais.length) etapas.raca.erros.push(...avisosFinais);

	let recursos = null;
	if (!docs.classe) etapas.classe = { erros: ["Escolha uma classe."], avisos: [] };
	else {
		recursos = recursosIniciais(docs.classe.system, finais);
		etapas.classe = { erros: [], avisos: [] };
	}

	etapas.revisao = { erros: String(rascunho.nome ?? "").trim() ? [] : ["Dê um nome ao personagem."], avisos: [] };
	const erros = Object.values(etapas).flatMap((e) => e.erros);
	return { etapas, base: atr.base, racial, finais, resumoRaca: resumo, recursos, erros, pronto: !erros.length };
}

/**
 * Dados do Actor a criar. Raça e classe vão embutidas, já resolvidas: atributos raciais gravados no item (sem
 * escolhas pendentes, para o sistema não abrir a janela de atributos dinâmicos) e as habilidades da raça como
 * itens com o mesmo ID, como o sistema faz ao arrastar a raça (`flags.tormenta20.grantedItems`).
 *
 * @param {object} rascunho
 * @param {{raca: object, classe: object, concessoes?: object[], racaUuid?: string, classeUuid?: string}} docs
 * @param {ReturnType<typeof avaliar>} avaliacao
 */
export function montarAtor(rascunho, docs, avaliacao) {
	const raca = structuredClone(docs.raca);
	const classe = structuredClone(docs.classe);
	const concessoes = (docs.concessoes ?? []).map((c) => structuredClone(c));
	delete raca._id;
	delete classe._id;

	raca.system.atributos = { ...avaliacao.racial };
	raca.system.atributosDinamicos = { ...(raca.system.atributosDinamicos ?? {}), value: [] };
	raca.flags = raca.flags ?? {};
	raca.flags.tormenta20 = { ...(raca.flags.tormenta20 ?? {}), grantedItems: concessoes.map((c) => c._id) };
	if (docs.racaUuid) raca._stats = { ...(raca._stats ?? {}), compendiumSource: docs.racaUuid };

	classe.system.niveis = 1;
	classe.system.inicial = true;
	if (docs.classeUuid) classe._stats = { ...(classe._stats ?? {}), compendiumSource: docs.classeUuid };

	return {
		name: String(rascunho.nome).trim(),
		type: "character",
		system: {
			atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, { base: avaliacao.base[a], racial: avaliacao.racial[a] }])),
			attributes: { nivel: { value: 1 } },
			detalhes: { raca: docs.raca.name }
		},
		items: [raca, ...concessoes, classe],
		flags: { [MODULE_ID]: { rascunho: structuredClone(rascunho) } }
	};
}
