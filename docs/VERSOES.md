# Versões — Reserva de Garagem

> A mais nova em cima. Detalhe de cada uma no `RELATORIO-v*.md`.

**v1.5.12** — **preparo para o mapa com 37 vagas iguais** (31/12/2026). Modo "conjunto único", DESLIGADO aqui: neste app o mapa
continua com 18 pequenas + 14 grandes + 5 extras, sem nenhuma mudança. Quem liga o modo é a aba Reservas do GarageSpot. O
tamanho "grande" escrito no PDF (GRANDE ou o modelo) passa a ser guardado na reserva. Testes: 361 + 105 + 75.

**v1.5.11** — **nome do hóspede quando o PDF só traz "ACOMPANHANTE1"** (30/12/2026). Em reserva de vários aptos, o Desbravador
escreve o nome só em um; nos outros o app pegava uma linha técnica da Booking ("Flags: booker_is_genius…"). Agora usa o nome de
quem está em outro apto da MESMA reserva (mesmo que esse apto seja sem garagem). "TBA…", "SEGUNDO PAX…" e "Room Nights" deixam de
virar nome. Conferido nos PDFs reais de 10/07 e 29/12: 8 nomes corrigidos, nenhum outro mudou. Testes: 354 + 105 + 75.

**v1.5.10** — **reencaixe inteligente + confirmada sempre à frente da aguardando + 5 extras + "sem garagem" em
grupo** (DB v6). Testes **531/531** (351 engine + 105 jsdom + 75 Playwright). Ver `RELATORIO-v1.5.10.md`.

**v1.5.9** — **nº OTA correto (Origem, nunca o localizador) + chaves `[ota]`/`[canal]` + "Copiar mensagem" no
Detalhe com marca de contatado + busca no Contato + Limpar preservando Gestão/telefones/histórico + reserva
multi-quarto sem apto não é duplicata** (DB v6, sem store novo). Testes **517/517** (342 engine + 105 jsdom +
70 Playwright), sem `skip` mascarando; amostras reais: 101 = 101 carros idênticos fora do Nº OTA; 0 duplicata.
Ver `RELATORIO-v1.5.9.md`.

**v1.5.8** — **motor do mapa: arraste sem sobreposição (troca → vaga de baixo → livre → overbooking, com
aviso) + encaixe estável (filtro não move nada; reimport/reabrir preservam) + central de pendências
(conflito PMS × manual, mais de 1 carro no apto, duplicatas) + "sem garagem" reversível + vaga extra p/
Confirmada + motos com quantidade real e pareamento visível** (DB v6, sem store novo). Testes **495/495**
(325 engine + 103 jsdom + 67 Playwright), sem `skip`; amostras reais: reservas 101 = 101 idênticas;
comandas 21 → 22 (só a correção da Qtde do apto 279). Ver `RELATORIO-v1.5.8.md`.

**v1.5.7** — **total de carros correto (fim da explosão) + arraste por carro + "X de N" recomputando +
botão Limpar + realce de fim de semana/feriado calculado** (sem schema, DB v6; sem store novo). Carros =
total da reserva (#26389: 4, não 20), com `GARAGEM 0N` por apto ainda somando (#26161 = 3); `ajustes`
chaveado por carro (`chaveCarro`/`resolverAjuste`, com fallback legado); N conta só quem tem garagem;
Limpar zera os dados de reserva preservando a Gestão; feriados nacionais calculados (fixos + móveis via
Páscoa), sem cadastro; realce de coluna que não confunde com os status. Testes **449/449** (293 engine +
100 jsdom + 56 Playwright), sem `skip`; hooks `[real]` verdes + **comparação parser antigo × novo no PDF
real: 101 = 101, conjuntos idênticos**. Ver `RELATORIO-v1.5.7.md`.

**v1.5.6.1** — **amarelo claro e translúcido, no mesmo estilo do azul e do verde** (correção visual sobre
o patch; sem schema, sem lógica, sem layout). `.cell-span.amarelo` deixou o fill sólido da v1.5.5 e voltou
à receita única do app (fundo `--amarelo-bg` no alpha padrão `.18`/`.12` + borda sólida `--amarelo` + nome
`--nome-amarelo`); `--sobre-amarelo` removido. Azul, verde, vermelho e roxo intactos; nenhum laranja.
Testes **406/406** (264 engine + 91 jsdom + 51 Playwright), sem `skip`; hooks `[real]` verdes. Ver
`RELATORIO-v1.5.6.1.md`.

**v1.5.6** — **vaga extra p/ hospedado em overbooking + numeração de vagas fixa + conferência
anti-duplicata (sinaliza, não apaga)** (sem schema, DB v6; sem store novo). Testes **387/387** (253 engine
+ 88 jsdom + 46 Playwright), sem `skip`; hooks `[real]` verdes (0 falso-positivo de duplicata no relatório
real). Ver `RELATORIO-v1.5.6.md`.

**v1.5.5** — **amarelo = cor da bolinha + arraste move só a arrastada + seletor de status inteiro + Contato
como fila de trabalho** (sem schema, DB v6). Amarelo sólido (fim do mostarda); **congelamento de layout** faz
o arraste manual mover só a reserva arrastada (import automático intacto); modal do detalhe rola sem cortar;
Contato lista **só Aguardando** (por status, flags não excluem), reativo, ordenado por chegada, com marca de
já contatado e "Abrir WhatsApp" por linha; telefone capturado do documento por presença, persistente, com
**prioridade do usuário**; **nenhum DDI assumido**. Testes **372/372** (245 engine + 83 jsdom + 44 Playwright),
sem `skip`. Ver `RELATORIO-v1.5.5.md`.

**v1.5.4** — **apresentação / interação** (sem schema, DB v6): amarelo derivado da bolinha "Aguardando",
**laranja de grupo removido por completo** (cor/bolinha/legenda/👥) com a cor seguindo o status real,
**"Carro 0N" dentro do bloco**, checkbox "Mostrar reservas editadas manualmente" + área ampliada, **"Vaga
extra" no menu de status só em overbooking** (via de acesso garantida, escolher não muda o status), e
**destaque persistente ao clicar**. Alocação e dados da v1.5.3 preservados. Testes **348/348** (235 engine
+ 73 jsdom + 40 Playwright) com os **2 hooks `[real]` agora rodando e verdes** (Comandas real → 21
hospedados; Reservas real sem regressão). Ver `RELATORIO-v1.5.4.md`.

**v1.5.3** — **ferramentas**: motos editáveis (2=1 vaga de carro), busca com destaque, vagas extras
(até 3) + overbooking→extra, adicionar reserva manual (encaixe + oferta de vaga extra + dedup "manter
uma só"), painel de edições manuais. Migração não-destrutiva **DB v5→v6** (`reservasManuais`). Testes
**325/325** (217 engine + 73 jsdom + 35 Playwright) + 2 hooks `[real]` + exercício com o PDF real. Ver
`RELATORIO-v1.5.3.md`.

**v1.5.2** — **correções visíveis**: nomes de reservas (menos "Hóspede"), obs de indisponibilidade →
"sem garagem" (com rede de segurança/notificação), amarelo × laranja distintos + ícone de grupo, aviso
de overbooking com período. Sem mudança de schema (DB **v5**). Testes **291/291** (198 engine + 63
jsdom + 30 Playwright) + 2 hooks `[real]` (pendentes de amostras) + exercício com o PDF real. Ver
`RELATORIO-v1.5.2.md`.

**v1.5.1.1** — **correção do parser do Comandas** (a v1.5.1 quebrava com o PDF real: esperava linha
única; o PDF.js entrega os campos em linhas separadas / outra ordem → 0 hóspedes → validação recusava).
`parsearComandas` reescrita **por regiões/estado** (independente de ordem; entrada/saída por ano de 4
dígitos; canal entre Extras/Taxas; veículo nas linhas GARAGEM) + **regra do período explícita**
(ocupação = entrada→saida; não usa a comanda diária; check-out libera). Validação aceita ≥1 hospedado.
Sem mudança de schema (DB **v5**). Testes **265/265** (181 engine + 57 jsdom + 27 Playwright) + 2 hooks
`[real]` prontos (pendentes das amostras em `amostras/`) + exercício com o PDF real de Reservas (37,
sem regressão). Ver `RELATORIO-v1.5.1.1.md`.

**v1.5.1** — 2º documento (Comandas / Hospedados): dois slots com emissão, validação por informação,
bloqueio de documento mais antigo, store `hospedados` (DB v4→v5), hospedados alocados/renderizados como
ocupantes de prioridade máxima e **arrastáveis/editáveis** (remoção → "Sem garagem (manual)"),
anti-duplicação entre os documentos. Ver `RELATORIO-v1.5.1.md`.

**Próximos passos** (adiados, ver `PLANEJAMENTO.md`): **calibrar a extração para outros PMSs** (quando
houver amostras reais); confirmação real de entrega + envio em massa (backend + WhatsApp Business API);
integração Reserva → Garage Spot.
