/**
 * Janela do assistente (ApplicationV2). Uma tela por etapa; o rascunho fica salvo no usuário, para retomar.
 */
import { ATRIBUTOS, METODOS, NOMES_ATRIBUTOS, calcularBase, grupoParaRerrolar, rolagemDoMetodo, valoresRolados } from "../regras/atributos.mjs";
import { valoresAbertos, textoModificadores } from "../regras/racas.mjs";
import { periciasDaClasse } from "../regras/classes.mjs";
import { nomePericia } from "../regras/pericias.mjs";
import { ETAPAS, MODULE_ID, avaliar, rascunhoVazio } from "../regras/rascunho.mjs";
import { carregarCatalogo, porLivro } from "../catalogo.mjs";
import { criarPersonagem } from "../aplicador.mjs";
import { regrasDaMesa } from "../configuracoes.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const T = (nome) => `modules/${MODULE_ID}/templates/${nome}.hbs`;
const sinal = (v) => (v > 0 ? `+${v}` : v < 0 ? `–${Math.abs(v)}` : "0");

export class AssistenteCriacao extends HandlebarsApplicationMixin(ApplicationV2) {
	static DEFAULT_OPTIONS = {
		id: "giria-criacao-aventureiro",
		tag: "form",
		classes: ["giria-criacao"],
		window: { title: "Criação de Aventureiro", icon: "fa-solid fa-hat-wizard", resizable: true },
		position: { width: 860, height: 680 },
		form: { handler: AssistenteCriacao.#aoMudar, submitOnChange: true, closeOnSubmit: false },
		actions: {
			irPara: AssistenteCriacao.#irPara,
			proximo: AssistenteCriacao.#proximo,
			voltar: AssistenteCriacao.#voltar,
			rolar: AssistenteCriacao.#rolar,
			escolherRaca: AssistenteCriacao.#escolherRaca,
			escolherClasse: AssistenteCriacao.#escolherClasse,
			recomecar: AssistenteCriacao.#recomecar,
			concluir: AssistenteCriacao.#concluir
		}
	};

	static PARTS = {
		nav: { template: T("nav") },
		regras: { template: T("regras"), scrollable: [""] },
		atributos: { template: T("atributos"), scrollable: [""] },
		raca: { template: T("raca"), scrollable: [".lista"] },
		classe: { template: T("classe"), scrollable: [".lista"] },
		revisao: { template: T("revisao"), scrollable: [""] },
		rodape: { template: T("rodape") }
	};

	etapa = "regras";
	rascunho = AssistenteCriacao.carregarRascunho();
	catalogo = null;
	ocupado = false;

	static carregarRascunho() {
		try {
			const salvo = game.user.getFlag(MODULE_ID, "rascunho");
			if (salvo) return foundry.utils.mergeObject(rascunhoVazio(), JSON.parse(salvo));
		} catch (e) {
			console.warn(`${MODULE_ID} | rascunho salvo ilegível, começando do zero`, e);
		}
		return rascunhoVazio();
	}

	#salvar = foundry.utils.debounce(() => game.user.setFlag(MODULE_ID, "rascunho", JSON.stringify(this.rascunho)), 400);

	/** @override */
	_configureRenderOptions(options) {
		super._configureRenderOptions(options);
		options.parts = ["nav", this.etapa, "rodape"];
	}

	/**
	 * O ApplicationV2 não tira da janela as partes que deixaram de ser renderizadas: sem isto, a tela da etapa
	 * anterior continuava lá e a nova era acrescentada depois do rodapé, tudo sobreposto.
	 * @override
	 */
	_replaceHTML(result, content, options) {
		for (const el of content.querySelectorAll(":scope > [data-application-part]")) {
			if (!options.parts.includes(el.dataset.applicationPart)) el.remove();
		}
		super._replaceHTML(result, content, options);
		// a etapa nova entra no fim; o rodapé volta para depois dela (só o rodapé se move, para não perder a rolagem)
		const rodape = content.querySelector(':scope > [data-application-part="rodape"]');
		if (rodape && rodape !== content.lastElementChild) content.append(rodape);
	}

	get regras() {
		return regrasDaMesa();
	}

	/** Raça e classe escolhidas, a partir do catálogo (dados do índice bastam para avaliar). */
	docsDoCatalogo() {
		const raca = this.catalogo?.racas.find((r) => r.uuid === this.rascunho.raca.uuid);
		const classe = this.catalogo?.classes.find((c) => c.uuid === this.rascunho.classe.uuid);
		return {
			raca: raca && { name: raca.nome, system: raca.system, flags: raca.flags },
			classe: classe && { name: classe.nome, system: classe.system, flags: classe.flags }
		};
	}

	/** @override */
	async _prepareContext() {
		this.catalogo ??= await carregarCatalogo({ outrosLivros: this.regras.outrosLivros });
		const regras = this.regras;
		const avaliacao = avaliar(this.rascunho, this.docsDoCatalogo(), regras);
		const idx = ETAPAS.findIndex((e) => e.id === this.etapa);
		return {
			rascunho: this.rascunho,
			regras,
			avaliacao,
			etapa: this.etapa,
			etapas: ETAPAS.map((e, i) => ({
				...e,
				numero: i + 1,
				ativa: e.id === this.etapa,
				pendente: (avaliacao.etapas[e.id]?.erros.length ?? 0) > 0
			})),
			primeira: idx === 0,
			ultima: idx === ETAPAS.length - 1,
			erros: avaliacao.etapas[this.etapa]?.erros ?? [],
			avisos: avaliacao.etapas[this.etapa]?.avisos ?? [],
			ocupado: this.ocupado
		};
	}

	/** @override */
	async _preparePartContext(parte, contexto) {
		contexto = await super._preparePartContext(parte, contexto);
		if (parte === "regras") Object.assign(contexto, this.#contextoRegras(contexto));
		if (parte === "atributos") Object.assign(contexto, this.#contextoAtributos(contexto));
		if (parte === "raca") Object.assign(contexto, this.#contextoRaca(contexto));
		if (parte === "classe") Object.assign(contexto, this.#contextoClasse(contexto));
		if (parte === "revisao") Object.assign(contexto, this.#contextoRevisao(contexto));
		return contexto;
	}

	#contextoRegras({ regras }) {
		return {
			metodos: regras.metodos.map((m) => METODOS[m]),
			livros: this.catalogo.livros,
			totalRacas: this.catalogo.racas.length,
			totalClasses: this.catalogo.classes.length
		};
	}

	#contextoAtributos({ regras, avaliacao }) {
		const estado = this.rascunho.atributos;
		const info = METODOS[estado.metodo] ?? METODOS.pontos;
		const metodos = regras.metodos.map((id) => ({ id, nome: METODOS[id].nome, fonte: METODOS[id].fonte, selecionado: id === estado.metodo }));
		const base = calcularBase({ orcamento: regras.orcamento, ...estado }).base;
		const linhas = ATRIBUTOS.map((a) => ({ id: a, nome: NOMES_ATRIBUTOS[a], base: sinal(base[a]), racial: sinal(avaliacao.racial[a]), final: sinal(avaliacao.finais[a]) }));

		const ctx = { metodos, info, linhas, orcamento: regras.orcamento, resto: avaliacao.etapas.atributos.resto };
		if (info.tipo === "pontos") {
			ctx.pontos = ATRIBUTOS.map((a) => ({
				id: a,
				nome: NOMES_ATRIBUTOS[a],
				opcoes: [-1, 0, 1, 2, 3, 4].map((v) => ({ v, rotulo: sinal(v), selecionado: Number(estado.pontos?.[a] ?? 0) === v }))
			}));
		} else if (info.tipo === "distribuir") {
			const valores = estado.metodo === "khalmyr" ? valoresRolados("khalmyr", []) : estado.valores ?? [];
			ctx.rolavel = estado.metodo !== "khalmyr";
			ctx.temValores = valores.length === 6;
			ctx.valores = valores.map((v, i) => ({ i, rotulo: sinal(v) }));
			ctx.distribuir = ATRIBUTOS.map((a) => ({
				id: a,
				nome: NOMES_ATRIBUTOS[a],
				opcoes: valores.map((v, i) => ({ i, rotulo: `${sinal(v)} (valor ${i + 1})`, selecionado: String(estado.atribuicao?.[a] ?? "") === String(i) }))
			}));
		} else {
			ctx.rolavel = true;
			ctx.temValores = !!estado.dados?.length;
			const destino = estado.destino ?? {};
			ctx.dados = (estado.dados ?? []).map((d, i) => ({
				i,
				valor: d,
				opcoes: ATRIBUTOS.map((a) => ({ id: a, nome: NOMES_ATRIBUTOS[a], selecionado: (destino[a] ?? []).includes(i) }))
			}));
		}
		return ctx;
	}

	#contextoRaca({ regras, avaliacao }) {
		const sel = this.catalogo.racas.find((r) => r.uuid === this.rascunho.raca.uuid);
		const ctx = { grupos: porLivro(this.catalogo.racas, sel?.uuid), raca: sel, abertas: regras.abertas };
		if (!sel) return ctx;
		const resumo = sel.resumo;
		const escolha = this.rascunho.raca;
		if (regras.abertas) {
			ctx.valoresAbertos = valoresAbertos(resumo).map((v, i) => ({
				i,
				rotulo: sinal(v),
				opcoes: ATRIBUTOS.map((a) => ({ id: a, nome: NOMES_ATRIBUTOS[a], selecionado: escolha.abertos?.[i] === a }))
			}));
		} else if (resumo.alternativas.length) {
			ctx.alternativas = resumo.alternativas.map((alt, i) => ({ i, rotulo: `+${alt.bonus} em ${alt.qtd} atributo(s)`, selecionada: Number(escolha.alternativa ?? 0) === i }));
			ctx.multiplasAlternativas = resumo.alternativas.length > 1;
			ctx.permitidos = resumo.permitidos.map((a) => ({ id: a, nome: NOMES_ATRIBUTOS[a], marcado: (escolha.atributos ?? []).includes(a) }));
			ctx.descricaoDinamica = resumo.descricaoDinamica;
		}
		ctx.resultado = textoModificadores(avaliacao.racial) || "nenhum";
		return ctx;
	}

	#contextoClasse() {
		const sel = this.catalogo.classes.find((c) => c.uuid === this.rascunho.classe.uuid);
		const ctx = { grupos: porLivro(this.catalogo.classes, sel?.uuid), classe: sel };
		if (!sel) return ctx;
		const p = periciasDaClasse(sel.system, sel.flags);
		ctx.pericias = {
			fixas: p.fixas.map(nomePericia).join(", "),
			alternativas: p.alternativas.map((alt) => alt.map(nomePericia).join(" ou ")).join("; "),
			numero: p.numero,
			escolhas: p.escolhas.map(nomePericia).join(", ")
		};
		return ctx;
	}

	#contextoRevisao({ avaliacao }) {
		const { raca, classe } = this.docsDoCatalogo();
		return {
			linhas: ATRIBUTOS.map((a) => ({ nome: NOMES_ATRIBUTOS[a], base: sinal(avaliacao.base[a]), racial: sinal(avaliacao.racial[a]), final: sinal(avaliacao.finais[a]) })),
			raca: raca?.name,
			classe: classe?.name,
			recursos: avaliacao.recursos,
			pendencias: Object.entries(avaliacao.etapas)
				.filter(([id]) => id !== "revisao")
				.flatMap(([, e]) => e.erros),
			podeCriar: game.user.can("ACTOR_CREATE")
		};
	}

	/* -------------------------------------------- */
	/*  Ações                                        */
	/* -------------------------------------------- */

	static async #aoMudar(_event, _form, formData) {
		const dados = foundry.utils.expandObject(formData.object);
		const r = this.rascunho;
		if ("nome" in dados) r.nome = dados.nome;
		if (dados.atributos) {
			const a = dados.atributos;
			if (a.metodo && a.metodo !== r.atributos.metodo) {
				r.atributos = { metodo: a.metodo, pontos: r.atributos.pontos };
			} else {
				if (a.pontos) r.atributos.pontos = Object.fromEntries(Object.entries(a.pontos).map(([k, v]) => [k, Number(v)]));
				if (a.atribuicao) r.atributos.atribuicao = Object.fromEntries(Object.entries(a.atribuicao).map(([k, v]) => [k, v === "" ? null : Number(v)]));
				if (a.dado) {
					const destino = Object.fromEntries(ATRIBUTOS.map((x) => [x, []]));
					for (const [i, atr] of Object.entries(a.dado)) if (atr) destino[atr].push(Number(i));
					r.atributos.destino = destino;
				}
			}
		}
		if (dados.raca) {
			if ("alternativa" in dados.raca) r.raca.alternativa = Number(dados.raca.alternativa);
			if (dados.raca.atributos) r.raca.atributos = Object.entries(dados.raca.atributos).filter(([, v]) => v).map(([k]) => k);
			if (dados.raca.abertos) r.raca.abertos = Object.fromEntries(Object.entries(dados.raca.abertos).filter(([, v]) => v));
		}
		this.#salvar();
		this.render();
	}

	static #irPara(_event, alvo) {
		this.etapa = alvo.dataset.etapa;
		this.render();
	}

	static #proximo() {
		const i = ETAPAS.findIndex((e) => e.id === this.etapa);
		this.etapa = ETAPAS[Math.min(i + 1, ETAPAS.length - 1)].id;
		this.render();
	}

	static #voltar() {
		const i = ETAPAS.findIndex((e) => e.id === this.etapa);
		this.etapa = ETAPAS[Math.max(i - 1, 0)].id;
		this.render();
	}

	/** Rola com o Roll do Foundry e mostra a rolagem no chat, para a mesa ver. */
	static async #rolar() {
		const estado = this.rascunho.atributos;
		const spec = rolagemDoMetodo(estado.metodo);
		if (!spec) return;
		const rolls = [];
		const rolarGrupo = async () => {
			const roll = await new Roll(`${spec.dados}d${spec.lados}`).evaluate();
			rolls.push(roll);
			return roll.dice[0].results.map((r) => r.result);
		};
		const grupos = [];
		for (let i = 0; i < spec.grupos; i++) grupos.push(await rolarGrupo());
		// Rolagem padrão: se a soma não chegar a 6, rola de novo o menor (até 20 vezes, por segurança)
		for (let n = 0; n < 20; n++) {
			const i = grupoParaRerrolar(estado.metodo, valoresRolados(estado.metodo, grupos));
			if (i < 0) break;
			grupos[i] = await rolarGrupo();
		}
		if (estado.metodo === "valkaria") {
			estado.dados = grupos[0];
			estado.destino = {};
		} else {
			estado.valores = valoresRolados(estado.metodo, grupos);
			estado.atribuicao = {};
		}
		estado.grupos = grupos;
		const resultado = estado.metodo === "valkaria" ? estado.dados.join(", ") : estado.valores.map(sinal).join(", ");
		await ChatMessage.create({
			speaker: ChatMessage.getSpeaker(),
			rolls,
			content: `<p><b>Criação de aventureiro</b>: atributos pelo método ${METODOS[estado.metodo].nome}.</p><p>Resultado: ${resultado}</p>`
		});
		this.#salvar();
		this.render();
	}

	static #escolherRaca(_event, alvo) {
		if (this.rascunho.raca.uuid === alvo.dataset.uuid) return;
		this.rascunho.raca = { uuid: alvo.dataset.uuid, alternativa: 0, atributos: [], abertos: {} };
		this.#salvar();
		this.render();
	}

	static #escolherClasse(_event, alvo) {
		this.rascunho.classe = { uuid: alvo.dataset.uuid };
		this.#salvar();
		this.render();
	}

	static async #recomecar() {
		const ok = await foundry.applications.api.DialogV2.confirm({
			window: { title: "Recomeçar" },
			content: "<p>Apagar este rascunho e começar um personagem novo?</p>"
		});
		if (!ok) return;
		this.rascunho = rascunhoVazio();
		this.etapa = "regras";
		await game.user.unsetFlag(MODULE_ID, "rascunho");
		this.render();
	}

	static async #concluir() {
		if (this.ocupado) return;
		this.ocupado = true;
		this.render();
		try {
			const actor = await criarPersonagem(this.rascunho, this.regras);
			await game.user.unsetFlag(MODULE_ID, "rascunho");
			this.rascunho = rascunhoVazio();
			this.etapa = "regras";
			ui.notifications.info(`${actor.name} foi criado.`);
			actor.sheet.render(true);
			this.close();
		} catch (e) {
			console.error(e);
			ui.notifications.error(e.message);
		} finally {
			this.ocupado = false;
			if (this.rendered) this.render();
		}
	}
}
