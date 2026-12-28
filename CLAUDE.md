# Reserva de Garagem do Hotel Gumz — regras do projeto

> Arquivo CURTO de propósito: é lido no início de toda conversa. Não colar aqui o relato de cada versão.

## O que é
App que lê os PDFs do PMS (Desbravador) — listagem de reservas e comandas em aberto — e monta o mapa de ocupação da garagem
no tempo. Usado no PC da recepção/reservas. **Será incorporado ao GarageSpot (v3)**; até lá continua funcionando separado.
O PDF é o caminho universal: qualquer PMS exporta relatório. Manter essa estratégia.

## Onde está cada coisa

| Preciso de… | Arquivo |
|---|---|
| Situação atual e próximo passo | `HANDOFF.md` |
| **Comportamentos que não podem quebrar** (ler a parte que for mexer) | `docs/COMPORTAMENTOS.md` |
| Resumo de cada versão / detalhe | `docs/VERSOES.md` / `RELATORIO-v*.md` |
| Ideias e decisões | `PLANEJAMENTO.md` |
| **Arquivo morto** (cópias idênticas de 28/12/2026; nada foi apagado) | `docs/historico/` |

App: `garagem-app/index.html`. Versão de abrir com dois cliques: `garagem-app/controle-garagem-standalone.html` (gerada).

## Regras inegociáveis
1. **O app nunca quebra** e nunca perde o que foi digitado: importar PDF não toca em telefones, ajustes, envios nem
   reservas manuais. Migração de dados nunca apaga.
2. **Data não se edita no app:** é verdade do PMS e só chega pelo PDF.
3. **Na dúvida, sinalizar e deixar o usuário decidir.** O app nunca exclui reserva nem resolve conflito sozinho.
4. **Nunca completar DDI** de telefone.
5. **Prioridade na garagem:** hospedado > confirmada > aguardando. Arraste mexe só no que foi arrastado; o reencaixe
   automático só roda quando o espaço muda.
6. Cor de status: fundo translúcido + borda + nome na mesma cor. O amarelo é o da bolinha "Aguardando".
7. **PDFs reais em `amostras/` têm dados de hóspedes:** nunca commitar.
8. **A 2.0 só com ordem do Douglas.** Versões pequenas (`1.5.11`); correção de um patch ganha mais um número (`1.5.10.1`).
9. A partir DESTE projeto, não alterar os repositórios do GarageSpot.
10. Mesmo caminho e nome de arquivo no PC: cada `.html` com nome diferente tem um banco próprio no navegador.

## Técnica
- HTML/JS puro + PDF.js 3.11.174 + IndexedDB `garagemGumz` v6. Sem servidor.
- Regras de decisão são funções puras entre `// ===ENGINE START===` e `// ===ENGINE END===` (testadas sem navegador).
- O id do ajuste é o CARRO (`chaveCarro`), não a reserva; ler sempre por `resolverAjuste`.

## Testar e gerar
```bash
npm install                                  # raiz, uma vez
node tests/engine.test.js && node tests/integration.test.js
npx playwright test                          # porta 8123; na nuvem, apontar para /usr/bin/google-chrome
cd garagem-app && node setup.js && node build-standalone.js   # sempre que mexer no index.html
```
Tudo verde antes de commitar, sem `test.skip`. Com PDFs em `amostras/`, os testes `[real]` também rodam.

## Ao terminar
`APP_VERSION`, standalone regenerado, linha em `docs/VERSOES.md`, `HANDOFF.md` atualizado, comportamento novo em
`docs/COMPORTAMENTOS.md`, commit e push (`master`). Levar ao PC do hotel é com o Douglas: Exportar na versão antiga,
Importar → Substituir na nova.
