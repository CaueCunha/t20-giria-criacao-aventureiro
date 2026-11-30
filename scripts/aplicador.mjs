/**
 * Aplicador: transforma o rascunho num Actor do sistema Tormenta20. Só roda no "Concluir".
 *
 * O Actor é criado de uma vez, com raça, habilidades da raça e classe embutidas (`montarAtor`). Depois, as
 * habilidades de 1º nível da classe entram pela progressão do Giria T20 (a mesma usada ao arrastar a classe).
 */
import { avaliar, montarAtor, MODULE_ID } from "./regras/rascunho.mjs";
import { GIRIA } from "./catalogo.mjs";

const giria = () => game.modules.get(GIRIA)?.api;
const resolver = (uuid) => giria()?.packs?.resolverUuid?.(uuid) ?? uuid;

/** Documentos de raça, classe e habilidades da raça, como objetos simples. */
export async function carregarDocumentos(rascunho) {
	const raca = rascunho.raca?.uuid ? await fromUuid(rascunho.raca.uuid) : null;
	const classe = rascunho.classe?.uuid ? await fromUuid(rascunho.classe.uuid) : null;
	const concessoes = [];
	const faltando = [];
	const vistos = new Set();
	for (const grant of raca?.system.grants ?? []) {
		for (const escolha of grant.choices ?? []) {
			const uuid = resolver(escolha.uuid);
			const doc = await fromUuid(uuid);
			if (!doc) {
				faltando.push(uuid);
				continue;
			}
			if (vistos.has(doc.id)) continue;
			vistos.add(doc.id);
			const dados = doc.toObject();
			foundry.utils.setProperty(dados, "_stats.compendiumSource", doc.uuid);
			concessoes.push(dados);
		}
	}
	return {
		raca: raca?.toObject() ?? null,
		classe: classe?.toObject() ?? null,
		racaUuid: raca?.uuid,
		classeUuid: classe?.uuid,
		concessoes,
		faltando
	};
}

/**
 * Cria o personagem.
 * @returns {Promise<Actor>}
 */
export async function criarPersonagem(rascunho, regras) {
	if (!game.user.can("ACTOR_CREATE")) {
		throw new Error("Sua conta não pode criar personagens neste mundo. Peça ao mestre a permissão \"Criar novos atores\".");
	}
	const docs = await carregarDocumentos(rascunho);
	const avaliacao = avaliar(rascunho, docs, regras);
	if (!avaliacao.pronto) throw new Error(avaliacao.erros.join(" "));
	if (docs.faltando.length) console.warn(`${MODULE_ID} | habilidades da raça não encontradas:`, docs.faltando);

	const dados = montarAtor(rascunho, docs, avaliacao);
	if (!game.user.isGM) dados.ownership = { default: 0, [game.user.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };
	// giriaSemEscolha: se o Giria reagir a algum item criado, que não abra janela de escolha
	const actor = await Actor.implementation.create(dados, { renderSheet: false, giriaSemEscolha: true });

	const classe = actor.itemTypes.classe?.[0];
	if (classe && giria()?.progressao?.aplicar && game.settings.get(GIRIA, "progressaoClasses")) {
		await giria().progressao.aplicar(classe, 0);
	}
	const { pv, pm } = actor.system.attributes;
	await actor.update({ "system.attributes.pv.value": pv.max, "system.attributes.pm.value": pm.max });
	return actor;
}
