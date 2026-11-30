import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { calcularBase, converter, custoPontos, grupoParaRerrolar, valoresRolados, valoresValkaria } from "../scripts/regras/atributos.mjs";
import { alternativasDinamicas, modificadoresRaciais, resumoRaca, valoresAbertos } from "../scripts/regras/racas.mjs";
import { lerPericiasDaClasse, periciasDaClasse, recursosIniciais } from "../scripts/regras/classes.mjs";
import { avaliar, montarAtor, rascunhoVazio } from "../scripts/regras/rascunho.mjs";

/** Raças e classes do Giria T20 (só atributos, perícias, PV e PM), geradas de t20-giria-biblioteca-de-arton. */
const GIRIA = JSON.parse(readFileSync(new URL("./fixtures/giria.json", import.meta.url)));
const raca = (n) => GIRIA.racas[n];
const classe = (n) => GIRIA.classes[n];

test("conversão da Tabela 1-1", () => {
	assert.deepEqual([3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((v) => converter(v)), [-2, -2, -1, -1, 0, 0, 1, 1, 2, 2, 3, 3, 4]);
});

test("conversão do método Nimb", () => {
	assert.deepEqual([1, 3, 4, 17, 18, 19, 20].map((v) => converter(v, { nimb: true })), [-3, -3, -2, 3, 4, 4, 5]);
});

test("pontos: custo da tabela e orçamento", () => {
	assert.equal(custoPontos({ for: 4, des: 2, con: 1, int: 0, sab: 0, car: -1 }), 7 + 2 + 1 - 1);
	assert.equal(custoPontos({ for: 5 }), null);
	const ok = calcularBase({ metodo: "pontos", pontos: { for: 3, des: 2, con: 2, int: 0, sab: 1, car: 0 } });
	assert.deepEqual(ok.erros, []);
	assert.equal(ok.resto, 1);
	const caro = calcularBase({ metodo: "pontos", pontos: { for: 4, des: 4, con: 0, int: 0, sab: 0, car: 0 } });
	assert.match(caro.erros[0], /gastou 14 pontos de 10/);
	const variados = calcularBase({ metodo: "pontos", orcamento: 15, pontos: { for: 4, des: 4, con: 0, int: 0, sab: 0, car: 0 } });
	assert.deepEqual(variados.erros, []);
});

test("rolagem padrão: exemplo do livro (13, 8, 15, 18, 10, 9 → 1, –1, 2, 4, 0, –1)", () => {
	// cada grupo de 4d6 tem um dado 1 descartado e soma o total do exemplo
	const grupos = [[6, 4, 3, 1], [3, 3, 2, 1], [6, 5, 4, 1], [6, 6, 6, 1], [4, 3, 3, 1], [3, 3, 3, 1]];
	assert.deepEqual(valoresRolados("rolagem", grupos), [1, -1, 2, 4, 0, -1]);
	// o exemplo soma 5: o livro manda rolar de novo o menor valor (o primeiro –1)
	assert.equal(grupoParaRerrolar("rolagem", [1, -1, 2, 4, 0, -1]), 1);
	assert.equal(grupoParaRerrolar("rolagem", [1, 0, 2, 4, 0, -1]), -1);
	assert.equal(grupoParaRerrolar("rolagem", [0, 0, 1, 1, -2, 0]), 4);
});

test("métodos de Heróis de Arton", () => {
	assert.deepEqual(valoresRolados("classica", [[1, 1, 1], [6, 6, 6]]), [-2, 4]);
	assert.deepEqual(valoresRolados("epica", [[1, 1, 1], [6, 6, 1]]), [-1, 4]);
	assert.deepEqual(valoresRolados("nimb", [[20, 1, 2, 18, 10, 12, 7]]), [5, -3, 4, 0, 1, -2]);
	assert.deepEqual(valoresRolados("khalmyr", []), [3, 3, 2, 1, 0, -1]);
});

test("Valkaria: exemplo do livro (bárbaro com For 18)", () => {
	const dados = [2, 2, 3, 3, 4, 5, 5];
	const { base, sobrando, erros } = valoresValkaria(dados, { for: [5, 6], des: [4, 0], con: [2, 3], sab: [1] });
	assert.deepEqual(base, { for: 4, des: 2, con: 2, int: -1, sab: 0, car: -1 });
	assert.deepEqual(sobrando, []);
	assert.deepEqual(erros, []);
	assert.match(valoresValkaria(dados, { for: [0], des: [0] }).erros[0], /duas vezes/);
});

test("distribuir: cada valor uma vez", () => {
	const estado = { metodo: "khalmyr", atribuicao: { for: 0, des: 1, con: 2, int: 5, sab: 3, car: 4 } };
	assert.deepEqual(calcularBase(estado).base, { for: 3, des: 3, con: 2, int: -1, sab: 1, car: 0 });
	const repetido = calcularBase({ ...estado, atribuicao: { ...estado.atribuicao, car: 0 } });
	assert.ok(repetido.erros.some((e) => /mais de um atributo/.test(e)));
});

test("atributos dinâmicos de todas as raças do Giria são lidos", () => {
	for (const r of Object.values(GIRIA.racas)) {
		const resumo = resumoRaca(r.system, r.flags);
		if (resumo.permitidos.length) assert.ok(resumo.alternativas.length, `${r.name}: "${resumo.descricaoDinamica}" não foi lido`);
	}
	assert.deepEqual(alternativasDinamicas("+2 em um atributo ou +1 em dois atributos"), [{ bonus: 2, qtd: 1 }, { bonus: 1, qtd: 2 }]);
	assert.deepEqual(alternativasDinamicas("+1 em outro atributo (exceto Carisma)"), [{ bonus: 1, qtd: 1 }]);
});

test("humano: +1 em três atributos diferentes", () => {
	const resumo = resumoRaca(raca("Humano").system);
	const ok = modificadoresRaciais(resumo, { atributos: ["for", "con", "sab"] });
	assert.deepEqual(ok.erros, []);
	assert.deepEqual(ok.mods, { for: 1, des: 0, con: 1, int: 0, sab: 1, car: 0 });
	assert.ok(modificadoresRaciais(resumo, { atributos: ["for"] }).erros.length);
});

test("lefou não pode pôr o bônus em Carisma", () => {
	const resumo = resumoRaca(raca("Lefou").system);
	const r = modificadoresRaciais(resumo, { atributos: ["for", "des", "car"] });
	assert.ok(r.erros.some((e) => /Carisma não pode/.test(e)));
});

test("anão fixo e raças abertas", () => {
	const resumo = resumoRaca(raca("Anão").system);
	assert.deepEqual(modificadoresRaciais(resumo, {}).mods, { for: 0, des: -1, con: 2, int: 0, sab: 1, car: 0 });
	assert.deepEqual(valoresAbertos(resumo), [2, 1, -1]);
	const aberta = modificadoresRaciais(resumo, { abertos: { 0: "for", 1: "int", 2: "car" } }, { abertas: true });
	assert.deepEqual(aberta.mods, { for: 2, des: 0, con: 0, int: 1, sab: 0, car: -1 });
	const repetida = modificadoresRaciais(resumo, { abertos: { 0: "for", 1: "for", 2: "car" } }, { abertas: true });
	assert.ok(repetida.erros.length);
});

test("perícias de todas as classes do Giria são lidas", () => {
	for (const c of Object.values(GIRIA.classes)) {
		const p = periciasDaClasse(c.system);
		assert.deepEqual(p.naoLidas, [], `${c.name}: ${p.naoLidas.join(" | ")}`);
		assert.ok(p.fixas.length + p.alternativas.length > 0, `${c.name}: sem perícias fixas`);
		if (c.system.pericias.numero) assert.ok(p.escolhas.length >= p.numero, `${c.name}: lista de escolha menor que o número`);
	}
});

test("perícias do guerreiro", () => {
	const p = lerPericiasDaClasse(classe("Guerreiro").system.pericias.inatas, 2);
	assert.deepEqual(p.fixas, ["fort"]);
	assert.deepEqual(p.alternativas, [["luta", "pont"]]);
	assert.ok(p.escolhas.includes("oficio") && p.escolhas.includes("refl"));
	assert.equal(p.numero, 2);
});

test("PV e PM do 1º nível", () => {
	assert.deepEqual(recursosIniciais(classe("Guerreiro").system, { con: 2 }), { pv: 22, pm: 3 });
	assert.deepEqual(recursosIniciais(classe("Arcanista").system, { con: -1 }), { pv: 7, pm: 6 });
});

test("rascunho completo vira um Actor", () => {
	const r = rascunhoVazio();
	r.nome = "Valéria";
	r.atributos.pontos = { for: 3, des: 2, con: 2, int: 0, sab: 1, car: 0 };
	r.raca = { uuid: "x", alternativa: 0, atributos: ["for", "des", "con"] };
	r.classe = { uuid: "y" };
	const docs = {
		raca: { _id: "r1", name: "Humano", type: "race", ...structuredClone(raca("Humano")) },
		classe: { _id: "c1", name: "Guerreiro", type: "classe", system: { ...structuredClone(classe("Guerreiro").system), niveis: 1, inicial: false } },
		concessoes: [{ _id: "g1", name: "Versátil", type: "poder", system: {} }]
	};
	const av = avaliar(r, docs);
	assert.deepEqual(av.erros, []);
	assert.deepEqual(av.finais, { for: 4, des: 3, con: 3, int: 0, sab: 1, car: 0 });
	assert.deepEqual(av.recursos, { pv: 23, pm: 3 });

	const ator = montarAtor(r, { ...docs, racaUuid: "Compendium.giria-t20.livro-basico.Item.r1" }, av);
	assert.equal(ator.type, "character");
	assert.deepEqual(ator.system.atributos.for, { base: 3, racial: 1 });
	const [racaItem, concessao, classeItem] = ator.items;
	assert.deepEqual(racaItem.system.atributosDinamicos.value, []);
	assert.deepEqual(racaItem.flags.tormenta20.grantedItems, ["g1"]);
	assert.equal(concessao._id, "g1");
	assert.equal(classeItem.system.inicial, true);
	assert.equal(racaItem._id, undefined);
	assert.equal(docs.raca._id, "r1", "não altera os documentos de origem");
});

test("rascunho incompleto aponta o que falta", () => {
	const av = avaliar(rascunhoVazio(), {});
	assert.equal(av.pronto, false);
	assert.ok(av.erros.includes("Escolha uma raça."));
	assert.ok(av.erros.includes("Dê um nome ao personagem."));
	assert.ok(av.etapas.atributos.avisos[0].includes("10 ponto"));
});
