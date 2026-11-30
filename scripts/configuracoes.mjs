/**
 * Configurações do mestre: as regras opcionais que valem na mesa. O jogador só vê o resultado na primeira etapa.
 * Raças Abertas vem do próprio sistema Tormenta20 (configuração "openRaces").
 */
import { MODULE_ID } from "./regras/rascunho.mjs";

export function registrarConfiguracoes() {
	const mundo = (chave, dados) =>
		game.settings.register(MODULE_ID, chave, {
			name: `GIRIA_CRIACAO.Settings.${chave}.name`,
			hint: `GIRIA_CRIACAO.Settings.${chave}.hint`,
			scope: "world",
			config: true,
			...dados
		});
	mundo("metodoRolagem", { type: Boolean, default: true });
	mundo("metodosHda", { type: Boolean, default: false });
	mundo("orcamentoPontos", {
		type: Number,
		default: 10,
		choices: { 5: "5 (pé no chão)", 10: "10 (padrão)", 15: "15 (épico)" }
	});
	mundo("outrosLivros", { type: Boolean, default: false, requiresReload: false });
}

/** Regras da mesa, lidas das configurações. */
export function regrasDaMesa() {
	const get = (k) => game.settings.get(MODULE_ID, k);
	const metodos = ["pontos"];
	if (get("metodoRolagem")) metodos.push("rolagem");
	if (get("metodosHda")) metodos.push("classica", "epica", "valkaria", "khalmyr", "nimb");
	let abertas = false;
	try {
		abertas = !!game.settings.get("tormenta20", "openRaces");
	} catch {
		abertas = false;
	}
	return { metodos, orcamento: Number(get("orcamentoPontos")) || 10, abertas, outrosLivros: !!get("outrosLivros") };
}
