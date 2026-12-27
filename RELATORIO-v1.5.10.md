# RELATÓRIO — v1.5.10 (27/12/2026)

**Reencaixe inteligente automático + prioridade da confirmada garantida + 5 vagas extras + "sem garagem" em grupo.**
DB segue **v6**, **sem store novo**, sem dependência nova. Feita na nuvem (Claude), direto do GitHub.

## 1. O defeito relatado (aguardando com vaga, confirmada no overbooking)
- **Causa:** `_promoverConfirmados` só tirava da vaga aguardando **não manual**. Se a aguardando tinha sido posta
  à mão (✋), a confirmada ficava no overbooking. Além disso, o overbooking automático fica preso entre
  redesenhos e só voltava a disputar vaga ao importar relatório.
- **Correção:** o reencaixe aplica a prioridade sobre **todos**, inclusive os encaixados à mão.
- **Prova:** o teste `[CASO DA RECEPÇÃO]` falha na v1.5.9 (4 confirmadas fora) e passa na v1.5.10.

## 2. Reencaixe inteligente (`reencaixarInteligente`, puro)
**Quando roda:** sem garagem (individual ou grupo), mudança de status, volta de "sem garagem", voltar ao
automático, reserva manual adicionada/removida, "usar o PMS" e importação. **Não roda** em arraste nem ao
colocar numa vaga extra: onde o usuário põe, fica.

**Como decide, em ordem:**
1. hospedado > confirmado > aguardando;
2. quem já está numa vaga normal **não cai** para o overbooking por causa de outro do **mesmo nível**;
3. mais reservas encaixadas (entre aguardando: mais diárias + canal, a régua que já existia);
4. menos mudanças: quem não precisa se mexer fica na mesma vaga.

Pode mover reservas encaixadas à mão e de dias à frente (decisão do Doug, 21/12/2026). Nunca muda status, datas
ou dados. Ninguém é mandado para vaga extra sozinho; quem está numa extra sobe se couber. Grande só vai para vaga
pequena se não houver como abrir uma grande. Quem já foi embora não é puxado.

**Na tela:** resumo ("Reencaixe: 6 reservas mudaram de vaga · 3 saíram do overbooking"), **Ver no mapa**,
**Desfazer** (vale até a próxima mudança no mapa) e registro em ✍️ Edições.

**Rede de segurança:** se o mapa novo não conferir ou tiver sobreposição, é descartado e fica o anterior.

## 3. Outros itens
- **Vagas extras:** 3 → 5 (`EXTRA4`, `EXTRA5`). O que estava em EXTRA1–3 continua.
- **Grupo:** no detalhe de reserva com 2+ veículos, "Sem garagem para todos (N)" e "Escolher quais"; o mesmo
  quadro confirma garagem em grupo. Grava junto e reencaixa uma vez.

## 4. Regra que mudou (teste D9)
O overbooking **manual** segura entre redesenhos, mas o próximo reencaixe pode subir a reserva. O **status**
manual continua sagrado.

## 5. Desempenho e testes
- 150 garagens simuladas com 300 reservas: média 6 ms, pior 33 ms; 0 sobreposição; 0 prioridade furada; 2ª
  rodada nunca mexe em nada.
- **531/531** (351 engine + 105 jsdom + 75 Playwright), sem `skip`. Eram 517.
- PDFs reais (10/07): 123 veículos, 0 overbooking, 0 sobreposição. Com 34 reservas fictícias por cima, marcar o
  grupo #27103 (3 aptos) sem garagem fez 3 saírem do overbooking.
- Ajuste em teste antigo: o clique no selo ⧉ passou a mirar o canto (com outra fonte, o centro caía no ✕).

## 6. Levar ao hotel sem perder nada
Cada arquivo com nome de versão tem banco próprio no navegador.
1. Na versão antiga: Gestão → **Exportar** backup.
2. Abrir a v1.5.10: Gestão → Importar → marcar **Substituir** → escolher o arquivo. ("Mesclar" não traz os
   modelos se já houver Gestão no arquivo novo.)
3. Importar os 2 PDFs do dia e conferir os modelos de mensagem.
