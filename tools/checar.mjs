/**
 * Checagens que não precisam do Foundry: todo template citado no código existe, os JSON são válidos e cada
 * módulo de script importa sem erro de sintaxe (só os de regras, que não usam globais do Foundry).
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const raiz = new URL("..", import.meta.url).pathname;
let falhas = 0;
const falha = (msg) => {
	falhas++;
	console.error(`✗ ${msg}`);
};

for (const f of ["module.json", "package.json", "lang/pt-BR.json"]) {
	try {
		JSON.parse(readFileSync(join(raiz, f), "utf8"));
	} catch (e) {
		falha(`${f}: ${e.message}`);
	}
}

const modulo = JSON.parse(readFileSync(join(raiz, "module.json"), "utf8"));
for (const f of [...modulo.esmodules, ...modulo.styles, ...modulo.languages.map((l) => l.path)]) {
	if (!existsSync(join(raiz, f))) falha(`module.json cita ${f}, que não existe`);
}

const app = readFileSync(join(raiz, "scripts/app/assistente.mjs"), "utf8");
for (const [, nome] of app.matchAll(/T\("([a-z-]+)"\)/g)) {
	if (!existsSync(join(raiz, "templates", `${nome}.hbs`))) falha(`template ${nome}.hbs não existe`);
}
for (const [, acao] of [...readdirSync(join(raiz, "templates"))].flatMap((t) => [...readFileSync(join(raiz, "templates", t), "utf8").matchAll(/data-action="([a-zA-Z]+)"/g)])) {
	if (!new RegExp(`${acao}: AssistenteCriacao\\.#${acao}`).test(app)) falha(`ação ${acao} usada num template não está registrada`);
}

for (const f of readdirSync(join(raiz, "scripts/regras"))) await import(join(raiz, "scripts/regras", f));

if (falhas) process.exit(1);
console.log("checagens ok");
