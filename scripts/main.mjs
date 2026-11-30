/**
 * T20 Giria - Criação de Aventureiro: assistente passo a passo para criar personagens de Tormenta20,
 * alimentado pelos compêndios do Giria T20 (t20-giria-biblioteca-de-arton).
 *
 * Abre pelo botão "Criar aventureiro" na aba de Atores, ou por `game.modules.get("giria-criacao-aventureiro").api.abrir()`.
 */
import { MODULE_ID } from "./regras/rascunho.mjs";
import { registrarConfiguracoes, regrasDaMesa } from "./configuracoes.mjs";
import { AssistenteCriacao } from "./app/assistente.mjs";

let janela = null;

export function abrir() {
	if (!game.modules.get("giria-t20")?.active) {
		ui.notifications.error("A Criação de Aventureiro precisa do módulo T20 Giria - Biblioteca de Arton ativo.");
		return null;
	}
	janela ??= new AssistenteCriacao();
	janela.render({ force: true });
	return janela;
}

Hooks.once("init", () => {
	registrarConfiguracoes();
	game.modules.get(MODULE_ID).api = { abrir, regras: regrasDaMesa, Assistente: AssistenteCriacao };
});

Hooks.on("renderActorDirectory", (_app, html) => {
	const raiz = html instanceof HTMLElement ? html : html?.[0];
	if (!raiz || raiz.querySelector(".giria-criacao-abrir")) return;
	const destino = raiz.querySelector(".header-actions") ?? raiz.querySelector(".directory-header");
	if (!destino) return;
	const botao = document.createElement("button");
	botao.type = "button";
	botao.className = "giria-criacao-abrir";
	botao.innerHTML = `<i class="fa-solid fa-hat-wizard"></i> Criar aventureiro`;
	botao.addEventListener("click", (ev) => {
		ev.preventDefault();
		abrir();
	});
	destino.append(botao);
});
