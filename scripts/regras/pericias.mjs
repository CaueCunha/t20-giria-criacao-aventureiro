/**
 * Perícias do sistema Tormenta20 (siglas de `system.pericias`), tiradas do contrato do Giria
 * (t20-giria-biblioteca-de-arton, tools/contrato/tormenta20.json).
 */
export const PERICIAS = {
	acro: "Acrobacia",
	ades: "Adestramento",
	atle: "Atletismo",
	atua: "Atuação",
	cava: "Cavalgar",
	conh: "Conhecimento",
	cura: "Cura",
	dipl: "Diplomacia",
	enga: "Enganação",
	fort: "Fortitude",
	furt: "Furtividade",
	guer: "Guerra",
	inic: "Iniciativa",
	inti: "Intimidação",
	intu: "Intuição",
	inve: "Investigação",
	joga: "Jogatina",
	ladi: "Ladinagem",
	luta: "Luta",
	mist: "Misticismo",
	nobr: "Nobreza",
	perc: "Percepção",
	pilo: "Pilotagem",
	pont: "Pontaria",
	refl: "Reflexos",
	reli: "Religião",
	sobr: "Sobrevivência",
	vont: "Vontade"
};

/** Ofício é uma família de perícias na ficha (Ofício: Alquimista, Armeiro...). A escolha exata vem depois. */
export const OFICIO = "oficio";

export const OFICIOS = {
	alfa: "Ofício: Alfaiate",
	alqu: "Ofício: Alquimista",
	arme: "Ofício: Armeiro",
	arte: "Ofício: Artesão",
	cozi: "Ofício: Cozinheiro",
	enge: "Ofício: Engenhoqueiro"
};

export const nomePericia = (id) => PERICIAS[id] ?? OFICIOS[id] ?? (id === OFICIO ? "Ofício" : id);
