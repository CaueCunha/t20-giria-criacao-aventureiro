# T20 Giria - Criação de Aventureiro

Módulo para **Foundry VTT v14** e o sistema **[Tormenta20](https://gitlab.com/vizael/Tormenta20) (≥ 1.6.4)** que guia o jogador, passo a passo, na criação de um personagem de Tormenta20. Os dados (raças, classes, origens, poderes) vêm dos compêndios do **T20 Giria - Biblioteca de Arton** (`giria-t20`), que precisa estar ativo.

## Instalação

No Foundry: *Add-on Modules → Install Module* e cole o manifesto:

```
https://github.com/CaueCunha/t20-giria-criacao-aventureiro/releases/latest/download/module.json
```

Ative o **T20 Giria - Biblioteca de Arton** e o **T20 Giria - Criação de Aventureiro** no mundo.

## Como usar

Na aba **Atores**, clique em **Criar aventureiro** (ou rode `game.modules.get("giria-criacao-aventureiro").api.abrir()`). O assistente mostra uma etapa por vez, na ordem do Livro Básico, e só cria a ficha no **Concluir**: fechar a janela ou recomeçar não deixa nada no mundo. O rascunho fica salvo na sua conta e volta quando você abre o assistente de novo.

Para um jogador criar a própria ficha, o mestre precisa dar a permissão **Criar novos atores** ao papel dele (*Configurar Permissões*).

### O que a versão 0.1 faz

| Etapa | O que acontece |
| --- | --- |
| Regras da mesa | Mostra os métodos de atributos liberados, os pontos, Raças Abertas e os livros em uso |
| Atributos | Pontos (10, ou 5/15 com Pontos Variados), rolagem 4d6 e os métodos de Heróis de Arton (Clássica, Épica, Valkaria, Khalmyr, Nimb). As rolagens aparecem no chat |
| Raça | Raças do Livro Básico e de Heróis de Arton (ou de todos os livros, se o mestre ligar), com os atributos à escolha e Raças Abertas |
| Classe | Classes e classes variantes, com PV, PM e perícias da classe |
| Revisão | Nome, atributos finais, PV e PM; **Concluir** cria a ficha com a raça, as habilidades da raça, a classe e as habilidades de 1º nível (pela progressão do Giria) |

Origem, divindade, perícias, complicações, magias e equipamento chegam nas próximas versões. Até lá, complete-os na ficha.

### Configurações do mestre

| Configuração | Padrão |
| --- | --- |
| Permitir atributos por rolagem | Ligado |
| Atributos variados (Heróis de Arton, p. 280) | Desligado |
| Pontos para atributos (5, 10 ou 15) | 10 |
| Raças e classes de outros livros | Desligado |

**Raças Abertas** (Heróis de Arton, p. 281) é a configuração do próprio sistema Tormenta20 (`openRaces`); o assistente segue o que estiver lá.

## Desenvolvimento

```bash
npm test   # regras (node --test) e checagens de manifesto e templates
```

- `scripts/regras/`: lógica pura (atributos, raças, classes, rascunho), sem Foundry, testada em `tests/` com os dados reais das raças e classes do Giria (`tests/fixtures/giria.json`).
- `scripts/catalogo.mjs`: lê o índice dos compêndios do Giria.
- `scripts/aplicador.mjs`: cria o Actor no Concluir.
- `scripts/app/assistente.mjs` e `templates/`: a janela (ApplicationV2 + Handlebars).

Para testar no Foundry, crie um link da pasta do repositório em `Data/modules/giria-criacao-aventureiro`.

Publicar: *Actions › Publicar versão › Run workflow* (ou uma tag `vX.Y.Z`).

## Aviso

Projeto de fãs, sem vínculo com a Jambô Editora. Tormenta20 é © Jambô Editora.
