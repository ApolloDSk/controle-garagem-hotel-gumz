# HANDOFF — Reserva de Garagem do Hotel Gumz

> Documento de contexto para o próximo chat começar correto. Ler junto com `CLAUDE.md`,
> `PLANEJAMENTO.md` e o `RELATORIO-*` mais recente. A memória vive **nos arquivos**, não na conversa.

## Estado atual
- **Versão entregue: v1.5.10** (27/12/2026) — reencaixe inteligente automático, prioridade da confirmada
  garantida, 5 vagas extras, "sem garagem" em grupo. Tags `pre-v1.5.10` e `v1.5.10`. Ver `RELATORIO-v1.5.10.md` e
  a seção "Comportamentos da v1.5.10" do `CLAUDE.md`. Testes 531/531. **PRÓXIMO:** validar no hotel e integrar ao
  GarageSpot (o executável foi descartado).
- **Versão anterior: v1.5.9** (28/10/2026) — DB v6, **sem store novo** (campos opcionais `localizador`/
  `canalOTA`/`linhaPMS` na reserva e `tipo` no `envios`). Ver `RELATORIO-v1.5.9.md` e a seção
  "Comportamentos da v1.5.9" do `CLAUDE.md`. Tags `pre-v1.5.9` e `v1.5.9`. ⚠ Feita em **retomada** (o
  notebook reiniciou no meio; o trabalho parcial não commitado foi conferido e continuado — caso B).
  **(A)** Nº OTA = nº da reserva na OTA, de `Origem (<canal>): <nº>`; **nunca o localizador** (guardado em
  `localizador`). Amostra: 69/69 com Origem têm número; 22 diretas = "não informado".
  **(B/C)** `[ota]` e `[canal]` (Booking.com / site oficial do hotel / Expedia / texto limpo), aviso de chave vazia.
  **(D)** "Copiar mensagem" no Detalhe (= texto do Contato) + "Última cópia" + `envios.tipo='copiado'`; ícone 💬
  de contatado no bloco enquanto Aguardando/overbooking.
  **(E)** Busca no Contato (nome/nº/OTA/apto/entrada dd/mm[/aaaa]) + período.
  **(F)** Limpar preserva Gestão + telefones + histórico; apaga reservas/hospedados/ajustes/manuais/posições/
  pendências. ⚠ Os "modelos sumidos" **não** vinham do Limpar (o store `gestao` nunca foi apagado por ele);
  hipótese mais provável: cada `.html` do Desktop (`file://`) tem banco próprio → versão nova abre vazia.
  Correção de fundo = **executável com armazenamento em local fixo** (requisito no `PLANEJAMENTO.md`).
  **(G)** #27316 (APF × TST sem apto) não é mais duplicata; mesma linha repetida segue alertando.
  Testes **517/517** (342 engine + 105 jsdom + 70 Playwright). Amostras: 101 = 101 carros idênticos fora do Nº
  OTA; comandas 22 (inalterado); 0 duplicata no relatório real.
  **PRÓXIMO: executável desktop** (ferramenta, ícone, onde ficam os dados — local fixo entre versões).
- **Versão anterior: v1.5.8** (27/10/2026) — **motor do mapa** (DB v6, **sem store novo**; campos novos
  OPCIONAIS em `ajustes`/`hospedados`; `localStorage` `garagem_layout`). Ver `RELATORIO-v1.5.8.md` e a seção
  "Comportamentos da v1.5.8" do `CLAUDE.md`. Tags `pre-v1.5.8` e `v1.5.8`.
  **(A)** Arraste **nunca sobrepõe e nunca é recusado** (`planejarDrop`: troca → vaga de baixo → livre mais
  próxima → overbooking; aviso + log); `aplicarAjustes` garante o invariante (fixação que colidiria é
  re-encaixada e avisada; `verificarSobreposicoes` = 0). Causa raiz: fixações eram empurradas na vaga sem
  checar ninguém (existia desde a v1.5.5).
  **(B)** Alocação **sempre sobre o conjunto completo** (filtro só recorta o desenho); layout persistido com
  impressão (datas+tamanho): reimport mantém o não alterado, reabrir mantém tudo. Causa raiz: alocava só a
  janela e o congelamento dependia de "assinatura janela+conjunto" em memória.
  **(C)** Retrato do PMS em toda edição → conflito = pendência com painel lado a lado (Manter / Usar o PMS).
  **(D)** "Sem garagem" reversível pela área "Editadas" (lista tudo; volta só os carros sem garagem). Causa:
  a área só listava o período visível e ficava escondida; Contato só lista Aguardando.
  **(E)** Vaga extra p/ Confirmada + "↩ Vaga normal livre".
  **(F)** Motos pela **Qtde** da comanda (amostra real apto 279: 2 motos — antes 1), pareamento mesma reserva
  primeiro, "Moto X de N", letra do grupo, vaga compartilhada. ⚠ Qtde de motos no relatório de **Reservas**
  não tem amostra → não há heurística (pedir PDF se aparecer).
  **(G)** Pendência "Mais de 1 carro no apartamento" (Confirmar exceção `EXC:<grupo>` / Corrigir).
  **(H)** Central "Pendências: N" (conflito + excesso + duplicata v1.5.6 inalterada).
  Testes **495/495** (325 engine + 103 jsdom + 67 Playwright), sem `skip`. Amostras: reservas 101 = 101
  idênticas; comandas 21 → 22 (só a correção F). ⚠ O hook `[real]` de Reservas tinha **bomba de calendário**
  (janela = hoje+30, amostra de julho) — corrigido no teste (enquadra o período da amostra).
  ⚠ **Caso conhecido:** #27316 (2 quartos sem apto atribuído) é "possível duplicata" pela regra da v1.5.6 —
  regra mantida por ordem; decisão do Doug.
  **PRÓXIMO: v1.5.9** (nº OTA por `Origem (…):`, `[ota]`, `[canal]`, Copiar mensagem + "contatado", busca no
  Contato, Limpar sem apagar modelos) → depois o **executável**.
- **Versão anterior: v1.5.7** (28/07/2026) — **total de carros correto (fim da explosão) + arraste por
  carro + "X de N" recomputando + botão Limpar + realce de fim de semana/feriado calculado** (sem schema,
  DB v6; **sem store novo**).
  **(7.1)** ⚠ **BUG CRÍTICO:** o total de garagem era aplicado **por bloco (= por apartamento)** dentro do
  laço do parser — a #26389 (5 aptos, `GARAGEM TOTAL 04 CARROS`) virava **5 × 4 = 20 carros**. Agora a
  expansão é **uma vez por reserva** (`expandirCarrosDaReserva`). Regra permanente: **`TOTAL 0N CARROS` =
  total da RESERVA (nunca multiplica)**; **`GARAGEM 0N CARROS` = por APARTAMENTO (soma)** — é o que mantém o
  #26161 em 3 vagas. 5 aptos / total 04 → 4 carros, **1 apartamento sem carro** (o app não decide qual).
  `repartirTiposCarro` lê "(03 PEQUENOS E 01 GRANDE)" só quando a soma bate com o total.
  **(7.2)** ⚠ **A chave do `ajustes` é o CARRO** (`chaveCarro` = `nro__apto__vagaIdx`); **store, keyPath
  (`nro`) e DB (v6) INALTERADOS** — mudou só o valor gravado, como já era com o hospedado (v1.5.1).
  Ler ajuste **sempre** por `resolverAjuste(res, ajustes)` (tem o **fallback legado** por nº, p/ o 1º carro).
  `congelarLayout`/`assinaturaLayout`/`chavesConflitantes`/placement: **todos por carro**. Mover um carro não
  mexe nos outros; regra da v1.5.5 preservada; vale p/ overbooking, extra e motos. `carrosDaChave(k)`:
  chave de carro → 1 carro; nº de reserva (Contato/Editadas) → todos os carros.
  **(7.3)** `mapaCarrosPorReserva(reservas, ajustes)` — **N = carros ainda com garagem**; baixa reindexa na hora.
  **(7.4)** **Limpar informações** (Gestão › Manutenção): apaga `reservas`/`hospedados`/`ajustes`/
  `reservasManuais`/**`contatos`**/**`envios`** e **PRESERVA `gestao`**, atrás de confirmação explícita
  (irreversível; avisa que telefones e envios somem). ⚠ **Não é migração** — a regra de migração
  não-destrutiva segue intacta.
  **(7.5)** **Feriados nacionais CALCULADOS** (`pascoa` Meeus/Butcher; 9 fixos + 4 móveis), **sem cadastro**,
  recalculando por ano. Municipais fora (parqueado, entram como lista embutida).
  **(7.6)** **Realce de coluna** por DATA: fim de semana quente, feriado verde, **feriado prevalece**. É
  **fundo** (`--fds-bg` .06/.07, `--feriado-bg` .07 × .18/.12 dos blocos, sem borda) → o "Aguardando"
  continua legível por cima. ⚠ **Nenhuma cor de bloco mudou — o tom do amarelo NÃO foi tocado.**
  Testes **449/449** (293 engine + 100 jsdom + 56 Playwright), sem `skip`; hooks `[real]` verdes +
  **comparação parser antigo × novo no PDF real: 101 = 101, conjuntos idênticos**.
  Ver `RELATORIO-v1.5.7.md`. Tags `pre-v1.5.7` e `v1.5.7`.
- **Versão anterior: v1.5.6.1** (27/07/2026) — **correção visual: o amarelo "Aguardando" voltou à receita
  translúcida do azul/verde.** Só CSS: **nenhuma** mudança de lógica, layout, schema (segue DB v6), store,
  caminho ou selo de gravação. A v1.5.5 pintava `.cell-span.amarelo` com **`background:var(--amarelo)`**
  (a cor SÓLIDA da bolinha, alpha 1) — era o único status fora do sistema e lia como **laranja/tijolo**.
  Agora `.cell-span.amarelo{background:var(--amarelo-bg);border:1.5px solid var(--amarelo)}`, **idêntico**
  a `.cell-span.azul`/`.hospedado`, com `--amarelo-bg` alinhado ao **alpha padrão do app** (`.18` escuro /
  `.12` claro — o mesmo de `--azul-bg`/`--hosped-bg`). Texto do nome voltou a **`--nome-amarelo`** (o par
  exato de `--nome-azul`/`--nome-hosped`: tint no tema escuro, âmbar escuro `#854d0e` no claro) e o
  **`--sobre-amarelo` foi REMOVIDO** (existia só para o fill sólido), junto do override de `.cell-info`.
  ⚠ **Nota importante:** no **tema escuro** o azul e o verde **não** usam texto escuro — usam um *tint claro
  da própria matiz* sobre o vidro escuro; texto escuro ali reprovaria no contraste. O critério real (e
  agora seguido pelo amarelo) é **"matiz própria: tint no escuro, tom escuro no claro"**. Azul, verde,
  vermelho e roxo **intactos**; nenhum laranja reintroduzido (`--laranja` segue só nos 4 usos de ALERTA).
  Testes **406/406** (264 engine + 91 jsdom + 51 Playwright), sem `skip`; hooks `[real]` verdes (Comandas
  → 21 hospedados; Reservas sem regressão). Ver `RELATORIO-v1.5.6.1.md`. Tags `pre-v1.5.6.1` e `v1.5.6.1`.
- **Versão anterior: v1.5.6** (27/07/2026) — **vaga extra p/ hospedado em overbooking + numeração de vagas
  FIXA (cima→baixo) + conferência anti-duplicata (sinaliza, NUNCA apaga)** (sem schema, DB v6; **sem store
  novo**). (6.1) `statusEditorHospedadoHTML(nro,st,ctx)` oferece "➕ Vaga extra (EXTRAn)" em overbooking
  (detalhe: `emOver=!!res._over`, sem `!ehH`); mover via `colocarEmVagaExtra` **mantém o status hospedado**;
  fora de overbooking não aparece. (6.2) rótulo das vagas por **posição visual** (P1 sempre no topo); o
  filtro cima↔baixo só reordena o conteúdo; `data-vaga`/drop/congelamento (v1.5.5) **intactos**;
  `mapaVagaLabel` (id de alocação→rótulo) no tooltip ✋ e no modal "mover". (6.3) `detectarDuplicatas` puro
  (nº+apto+vagaIdx repetido **ou** nº OTA sob ≥2 nºs) — **multi-carro/multi-apto/homônimos NÃO alertam**,
  hospedados e `AUTO*` fora; selo `⧉` nos **dois** blocos, clicar **isola** o par (`dup-isolando`/`dup-foco`,
  reusa a busca), `✕` **dispensa nos dois**; **dispensa não-permanente** (`duplicatasDispensadas` = Set limpo
  a cada import → reaparece se o relatório reproduzir o par); **nunca exclui sozinho**. Testes **387/387**
  (253 engine + 88 jsdom + 46 Playwright), sem `skip`; hooks `[real]` verdes (**0 duplicata falsa** no
  relatório real). Ver `RELATORIO-v1.5.6.md`. Tags `pre-v1.5.6` e `v1.5.6`.
- **Versão anterior: v1.5.5** (24/07/2026) — **amarelo + arraste + modal + fila de contato (sem schema,
  DB v6):** ~~**amarelo = a cor SÓLIDA da bolinha** (fonte única `--amarelo`; texto por
  `--sobre-amarelo`)~~ — **REVERTIDO na v1.5.6.1** (o fill sólido lia como laranja/tijolo; o amarelo voltou
  à receita translúcida do azul/verde e `--sobre-amarelo` deixou de existir);
  **arraste manual move SÓ a reserva arrastada** — **congelamento de layout**
  (`congelarLayout` + 3º parâmetro `layoutSeed` de `aplicarAjustes`, ativado por assinatura
  `janela+conjunto` no `renderMapa`): destino livre → nenhuma outra se move; destino ocupado → só a(s)
  conflitante(s) reacomoda(m); **realocação global por arraste PROIBIDA**; **alocação automática na
  importação intacta**; **modal do detalhe rola por dentro** (`max-height:92vh`+`overflow-y:auto`, seletor
  de status inteiro em janela baixa/mobile); **Contato = fila de trabalho "Aguardando"** (chips removidos;
  filtra por **status**, flags overbooking/vaga-extra não excluem; reativa; ordenada por chegada; já
  contatado via `envios`; "Abrir WhatsApp" desabilitado sem telefone; copiar nº/telefone/mensagem da
  Gestão/prancheta mantidos); **telefone do documento por presença** (`telefoneDoDocumento`) + persistência
  + **prioridade do usuário**; **`normalizePhone` nunca injeta DDI** (`+55` proibido), aviso p/ número curto
  (`telefoneCurto`). Testes **372/372** (245 engine + 83 jsdom + 44 Playwright), sem `skip`. Parqueado:
  captura de **e-mail**. Ver `RELATORIO-v1.5.5.md`. Tags `pre-v1.5.5` e `v1.5.5`.
- **Versão anterior: v1.5.4** (18/07/2026) — **apresentação / interação (sem schema, DB v6):** amarelo
  **derivado da bolinha "Aguardando"** (sem "mostarda"); **laranja de grupo removido por completo**
  (cor/bolinha/legenda/👥) — a **cor segue o status real** (`laranja_*` só como chave de alocação, cor
  lida de `garagemOrig`); **"Carro 0N" DENTRO do bloco** (só quando a mesma reserva tem >1 carro);
  **checkbox "Mostrar reservas editadas manualmente"** + área ampliada (status manual + incluídas ✍️ que
  seguem no mapa + posição/vaga extra); **"Vaga extra" no menu de status só em overbooking** (**via de
  acesso garantida**: alcançável sem extra em uso; desabilitada com razão se as 3 estiverem ocupadas;
  **escolher não altera o status**, grava `EXTRAn`+auditoria); **destaque persistente ao clicar** (sem
  escurecer; permanece ao fechar o detalhe; pan não limpa). Alocação e dados da v1.5.3 preservados.
  Testes **348/348** (235 engine + 73 jsdom + 40 Playwright). **✅ Validação com PDF real EXECUTADA** —
  os PDFs já estão em `amostras/`: **Comandas real → 21 hospedados limpos** (encerra a pendência do
  parser de Comandas da v1.5.1.1) e **Reservas real sem regressão**; os 2 hooks `[real]` rodam e passam
  (o do Comandas passou a usar `expect.poll`, não `waitForFunction(async …)`). Ver `RELATORIO-v1.5.4.md`.
- **Versão anterior: v1.5.3** (10/07/2026) — **Patch 2 (ferramentas):** motos editáveis (**2 = 1 vaga
  de carro**, cross-reserva; ímpar sozinha; **arrastáveis**; par manual na mesma vaga; sem seção Moto
  separada), **busca com destaque** (nº/nome/apto/modelo; dim+contorno+auto-scroll+contagem),
  **vagas extras** (até 3, `EXTRAn`; surgem só quando usadas; overbooking→extra), **adicionar reserva
  manual** (`reservasManuais`, DB **v5→v6**; encaixe + oferta de vaga extra + **dedup "manter uma só"**
  + removível + auditoria + ✍️), **painel de edições manuais**. Migração não-destrutiva. Testes
  **325/325** (+2 hooks `[real]`). Regra `amostras/` mantida (validação com PDF real pendente).
- **Versão anterior: v1.5.2** (10/07/2026) — **Patch 1 (correções visíveis):** nomes de reservas
  (menos "Hóspede"; `extrairNomes` exato→tolerante→heurística, zero-regressão), **obs de
  indisponibilidade → "sem garagem"** (`obsIndicaSemGaragem`; explícito sai do mapa, ambíguo lança +
  **notifica** no painel `#avisos`), **amarelo × laranja distintos** + **ícone 👥** no grupo, **aviso de
  overbooking com período** (`overbookingPeriodos`). Sem mudança de schema. Testes **291/291**.
  ⚠ **Regra permanente `amostras/`:** enquanto vazia, imprimir o caminho absoluto p/ o usuário largar
  os PDFs reais (`C:\Users\RBMarketing\Documents\GitHub\controle-garagem-hotel-gumz\amostras\`); validar
  quando presentes. **Validação com o PDF que reproduz "Hóspede" e com o Comandas real: PENDENTE.**
  **Próximo: v1.5.3 (ferramentas)** — ver `PLANEJAMENTO.md`.
- **v1.5.1.1** (09/07/2026) — correção do parser do Comandas para a **ordem de leitura real do PDF.js**
  (parser **por regiões/estado** + **regra do período**). Testes 265/265.
- **Versão anterior: v1.5.1** (08/07/2026). Repo único: `ApolloDSk/controle-garagem-hotel-gumz`
  (branch `master`). ⚠ **Nunca** tocar nos repos do **Garage Spot** (`garagespot-*`) — outro projeto.
- App canônico: `garagem-app/index.html`; standalone (Chrome): `garagem-app/controle-garagem-standalone.html`
  (regenerar com `node build-standalone.js` em `garagem-app/` sempre que mexer no `index.html`).
- Stack: HTML/JS/CSS puro + PDF.js + IndexedDB (DB `garagemGumz` **v5**: stores `reservas`,
  `contatos`, `gestao`, `ajustes`, `envios`, **`hospedados`**). Sem backend, sem APK.
- **⚠ Versionamento 1.5.x:** incrementos pequenos (`1.5.2`, …); correção sobre patch = `1.5.2.1`.
  **A 2.0 NÃO sai sem ordem explícita do Douglas** (reservada p/ a versão mais redonda).
- **Roadmap local (sem backend) CONCLUÍDO** (v1.0.0 → v1.5.1). O que falta exige infraestrutura ou
  amostras de outros PMSs (para calibrar a extração do Comandas).

## O que a v1.5.1 entregou (2º documento — Comandas / Hospedados)
1. **Dois slots** (Reservas / Hospedados) com **emissão** do documento sempre visível; parse pelo
   conteúdo. Núcleos testáveis `aplicarUploadReservas`/`aplicarUploadHospedados`.
2. **Validação por informação** (`validarDocumentoReservas`/`validarDocumentoComandas`): gera se
   extraiu a info (qualquer formato/PMS), **recusa + avisa** se não. **Bloqueio de documento mais
   antigo** (`compararEmissao`; emissão via `CreationDate`/`getMetadata` + reforço impresso).
3. **Parser `parsearComandas`** (pura): apto/nome/período/canal(opcional); veículo pelo PDV GARAGEM
   (CARRO→P, CAMIONETE→G, MOTO→moto); **tamanho opcional → padrão**; auto-filtro; multi-veículo.
   Extrator **isolado/plugável**, calibrado no Desbravador (única amostra).
4. **Hospedados** (store `hospedados`, DB **v4→v5**) como **ocupantes de prioridade máxima**, **render
   próprio** (🏠, `.cell-span.hospedado`), **arrastáveis e editáveis** (editor "Na garagem ↔ Saiu";
   remoção → área "Sem garagem (manual)" com auditoria/persistência/divergência) reusando `ajustes`
   pela **chave estável** = `${apto}__${entradaISO}__${tipoVeiculo||'x'}`.
5. **Anti-duplicação** (`dedupeReservasHospedados`): mesmo apto + período sobreposto → hospedado
   prevalece; a reserva não é desenhada. Migração não-destrutiva; reimport de um slot não afeta o
   outro. Testes **256/256** + exercício de ponta a ponta com o PDF real.

## O que a v1.5.0 entregou
1. **Status manual editável** (Confirmado/Aguardando/**Sem garagem**) no **detalhe** (Mapa) e na aba
   **Contato**, com **auditoria** `ultimaAlteracao:{funcionario(nome-texto do padrão), dataHora(ISO)}`.
   Funções puras `statusDerivadoDoPDF`/`statusEfetivo`/`pmsDivergente`. **"Sem garagem" tira do mapa.**
2. **Filtro + área "Sem garagem (manual)"** (checkbox `#chk-semgar`, cor `--semgar`, abaixo do
   overbooking) com status **re-editável** → a reserva **volta ao mapa**.
3. **Divergência com o PMS** sinalizada (badge + marcador ◆ + tooltip com quem/quando). Ajuste manual
   **preservado na reimportação**; some quando o PDF passa a bater.
4. **Arraste para dentro/fora do overbooking** (sentinela `"OVERBOOKING"` em `vagaIdManual`): **visual/
   organização — NÃO muda status nem PMS**; mover para overbooking **libera a vaga** e realoca os
   automáticos. Motos seguem **não arrastáveis**. ✋ + "Voltar ao automático" limpa **só o placement**.
5. Store **`ajustes` estendido** (DB **segue v4**; registros antigos válidos; `salvarAjuste`/
   `salvarStatusManual` preservam os campos não editados via `_montarAjuste`).

## O que a v1.4.0 entregou
1. **`[nome]` em formato de nome próprio** (`formatarNomeProprio`: conectores minúsculos, acentos,
   hífen) — só na **saída** da chave `[nome]`; não altera o dado armazenado.
2. **Contato:** clicar em **qualquer parte da reserva** seleciona (controles internos com `stopPropagation`).
3. **Status "enviado"** (renomeado de "resolvido"), **derivado do histórico** (`statusEnvioReserva`);
   **digitar telefone não marca**; registro nasce no **disparo do `wa.me`** (`registrarEnvio`).
   ⚠ **"enviado" = envio disparado, NÃO entrega confirmada** (entrega real exige WhatsApp Business API).
4. **Store `envios`** (DB **v4**, `id` autoincrement + índice `nro`): histórico por hospedagem; só o
   envio escreve; **reimport do PDF não apaga**. **Prancheta** (canto inferior direito) no **Contato**
   (reserva selecionada) e no **detalhe** do Mapa, com data/hora/funcionário (nome-texto) + estado vazio.
5. **Detalhe:** copiar **nº PMS e OTA** ao clicar (fallback `file://`).
6. **Mapa:** **pan vertical + horizontal** no fundo; arraste de **bloco** = mover vaga (v1.3.0) inalterado
   (decisão pela origem do `pointerdown`).

## O que a v1.3.0 entregou
1. **Edição manual por arraste — só trocar de VAGA** (carros P/G). Pointer Events + ghost +
   **limiar 5px** (clique abaixo do limiar abre o **detalhe**). Vaga alvo por **`data-vaga`**
   (funciona com ordenação cima↔baixo).
2. ⚠ **DATA PROIBIDA NO APP:** o arraste muda só a vaga; datas vêm do PMS (PDF) e nunca mudam.
3. **Confirmação obrigatória** ("mover de X para Y; datas não mudam") + aviso de **conflito
   não-destrutivo**; Cancelar/ESC/fora reverte sem persistir.
4. Marcador **✋** + "Voltar ao automático" (apaga o ajuste do `nro`).
5. Store **`ajustes`** (DB v3, chave `nro`, sem campo de data): só a edição manual escreve;
   **sobrevive à reimportação do PDF**.
6. **Escopo (na v1.3.0):** carros (P/G). **Motos e overbooking não eram arrastáveis** — a v1.5.0
   passou a permitir arrastar **overbooking** (motos seguem fora).

## v1.1.0 / v1.2.0 (mantidos)
Abas Mapa/Contato/Gestão com ícones; copiar PMS/OTA; telefone Confirmar↔Editar; ordenação das
vagas; info de upload; check-in no passado (borda cortada). Gestão (Empresa/Funcionários/Modelos/
Backup); Modelos com chaves `[nome][data][canal][empresa][funcionario]` (substituição real);
envio com preview/troca/editar; Backup export/import (Mesclar/Substituir).

## Testes (versionados em `tests/`) — 212/212
- `npm install` (jsdom, fake-indexeddb, @playwright/test) + `npx playwright install chromium`.
- `npm run test:engine` (141) · `npm run test:integration` (47) · `npx playwright test` (24).
- **Regra:** tudo verde antes de commitar; **sem `test.skip`** mascarando; corrigir causa raiz.
- Funções puras testáveis ficam **dentro** dos marcadores `// ===ENGINE START/END===`.
- ⚠ Estado (`gestaoConfig`, `contatoGrupos`, `db`, `ajustesMap`, `ultimaAlocacao`, **`layoutCongelado`**,
  **`enviosPorNro`**, `todasReservas`) é **escopo de módulo** (não em `window`). Para testar posições use o
  **DOM** (`.cell-span[data-nro]` → `closest('[data-vaga]')`) ou o puro `congelarLayout(aloc)`; para o resto,
  use handlers/accessors globais
  (`salvarAjuste`, `removerAjuste`, `aplicarAjustes`, `registrarEnvio`, `getGestaoConfig()`,
  `dbGetAll(store)`, `ativasNoPeriodo()` etc.).
- **Boot determinístico:** `init()` expõe `window.__appReady`; o harness aguarda o boot COMPLETO
  (`aguardarBoot`) — corrige a flakiness pré-existente de timing **na raiz** (sem mascarar).

## Avisos que NÃO podem se perder
- **DATA PROIBIDA NO APP** (só troca de vaga). **`alocarVagas(rP, seed)`**: `seed` é opcional e
  retrocompatível — sem `seed`, comportamento idêntico ao automático v1.0.0.
- **Migração não-destrutiva:** novo store via `onupgradeneeded`; nunca apagar dados do usuário.
  Reimport do PDF **não toca** em `contatos`/`gestao`/`ajustes`.
- **Conflito é não-destrutivo** (nunca desloca ninguém; só sinaliza).
- ⚠ **Limitação `wa.me` (v1.4.0):** "enviado" = o app **disparou** o `wa.me`; **não** confirma
  entrega/leitura (exige WhatsApp Business API/backend). Status é **derivado** do store `envios`
  (`statusEnvioReserva`), nunca do telefone. Reimport do PDF **não toca** em `envios`.
- **`[nome]` formatado** (`formatarNomeProprio`) é **só na saída** da chave; `nomeCompleto` segue cru.
- **v1.5.0 — ajuste manual NUNCA sobrescrito pela reimportação** (status **e** placement, por `nro`);
  divergência com o PMS só é **sinalizada** (`pmsDivergente`). **Mover para overbooking é visual** — não
  altera `statusEfetivo` nem o PMS. **`statusEfetivo`** = override manual (`ajustes.statusManual`) sobre
  `statusDerivadoDoPDF`. Store `ajustes` foi **estendido** (segue DB v4; registros antigos válidos).
- Substituição de chaves nunca deixa literal (v1.2.0); limitação de caminho do navegador (v1.1.0);
  check-in no passado só aparece se constar no PDF.
- Alocação automática (amarelos/azuis/score/best-fit/overbooking) é **intocável**.

## Próximos passos (exigem infraestrutura)
- **Confirmação real de entrega da mensagem** (entregue/lida): exige WhatsApp Business API/backend.
- **Envio em massa via WhatsApp:** backend Node.js + WhatsApp Business API (Meta), templates
  aprovados; a lógica de mensagem (`substituirChaves`/modelos) já é reutilizável.
- **Integração Reserva → Garage Spot:** camada compartilhada; passo leve via export/import
  (Backup da v1.2.0 é base; chave = `nro`).
- **Adiados:** **motos** arrastáveis; (opção) arraste "posicional" sem realocar os automáticos;
  mapeamento de `[canal]`; múltiplas empresas; modelo p/ confirmadas/azuis.

## Tags
- `pre-v1.0.0`, `v1.0.0`, `pre-v1.1.0`, `v1.1.0`, `pre-v1.2.0`, `v1.2.0`, `pre-v1.3.0`, `v1.3.0`,
  `pre-v1.4.0`, `v1.4.0`, `pre-v1.5.0`, `v1.5.0`, `pre-v1.5.1`, `v1.5.1`, `pre-v1.5.1.1`, `v1.5.1.1`,
  `pre-v1.5.2`, `v1.5.2`, `pre-v1.5.3`, `v1.5.3`, `pre-v1.5.4`, `v1.5.4`, `pre-v1.5.5`, `v1.5.5`,
  `pre-v1.5.6`, `v1.5.6`, `pre-v1.5.6.1`, `v1.5.6.1`, `pre-v1.5.7`, `v1.5.7`, `pre-v1.5.8`, `v1.5.8`.
