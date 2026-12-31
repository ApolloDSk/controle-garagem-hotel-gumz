/*
 * Testes E2E (Playwright + Chromium, navegador real, servido por HTTP) — Reserva de Garagem v1.1.0.
 *   npx playwright test
 */
const { test, expect } = require('@playwright/test');
const os = require('os');
const path = require('path');
const fs = require('fs');

// v1.5.1.1 — procura PDFs reais em amostras/ (o usuário coloca depois). Hook pronto p/ validar
// contra o documento REAL; se não houver amostra, o teste é pulado com motivo (não mascara bug).
const AMOSTRAS_DIR = path.join(__dirname, '..', 'amostras');
function acharAmostras(regex) {
  try { return fs.readdirSync(AMOSTRAS_DIR).filter(f => /\.pdf$/i.test(f) && regex.test(f)).map(f => path.join(AMOSTRAS_DIR, f)); }
  catch (e) { return []; }
}

// ── PDF sintético com datas relativas a hoje (determinístico) ──
function pad(n) { return String(n).padStart(2, '0'); }
function fmtBloco(d) { return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`; }
function fmtSai(d) { return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; }
function dias(n) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
function bloco(nro, ent, sai, apto, origem, obs, hosp) {
  return `${fmtBloco(ent)} ${fmtSai(sai)} 1 2 ${apto} ABC ${nro} H\n${origem}\nObs do Apto: ${obs}\nHóspedes :\n${hosp}\n${hosp}\nDesbravador Software`;
}
function montarPDF() {
  const hoje = dias(0), maisTarde = dias(5), ontem = dias(-2), depois = dias(3);
  return [
    bloco('30001', hoje, maisTarde, '201', 'WHATSAPP', 'GARAGEM PEQUENO', 'ANA PEQUENA'),
    bloco('30002', hoje, maisTarde, '202', 'BOOKING 413101ID20542561', 'GARAGEM GRANDE Origem (Booking): 6093516736 / BED PREFERENCE', 'BRUNO GRANDE'),
    bloco('30003', hoje, maisTarde, '203', 'EXPEDIA', 'VERIFICAR INTERESSE SEM CLASSIF', 'CARLA AMARELA'),
    bloco('30004', ontem, depois, '204', 'WHATSAPP', 'GARAGEM PEQUENO', 'DAVI PASSADO'),
  ].join('\n');
}

// v1.5.1 — Comandas em aberto (datas dd/mm/aaaa relativas a hoje)
function fmtComandaData(d) { return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
function blocoComanda(apto, nome, ent, sai, canal, desc) {
  return `        ${apto} ${nome} ${fmtComandaData(ent)}      ${fmtComandaData(sai)}      ${canal}      Extras
GARAGEM           ${fmtBloco(ent)}       1 ESTACIONAMENTO ${desc}
                                                     40,00           0,00 Lançamento      0     0    ${apto} FUNC X`;
}
function montarComandas(list) {
  const hoje = dias(0), maisTarde = dias(5), ontem = dias(-2), depois = dias(3);
  const blocos = list || [
    blocoComanda('501', 'HOSPEDE CARRO', hoje, maisTarde, 'BOOKING.COM', 'CARRO DE PASSEIO'),
    blocoComanda('502', 'HOSPEDE GRANDE', ontem, depois, '', 'CAMIONETE - BAIXA60,00'),
  ];
  return `HOTEL GUMZ                     Comandas em aberto - detalhado            Página:    1
Filtro: Lançadas até 31/12/3000 | Todas contas:sim |
` + blocos.join('\n');
}

async function boot(page) {
  await page.goto('/index.html');
  await page.waitForFunction(() => /salvo|mem/.test(document.getElementById('db-chip').textContent));
}
async function importar(page) {
  await page.evaluate(async (txt) => { await window.importarPDF(window.parsear(txt)); }, montarPDF());
  await page.waitForSelector('.cell-span');
}
async function importarComandas(page, txt) {
  await page.evaluate(async (t) => { await window.importarComandas(window.parsearComandas(t)); }, txt || montarComandas());
  await page.waitForSelector('.cell-span.hospedado');
}

test('smoke: carrega, rodapé v1.5.1, abas (Mapa/Contato/Gestão), dois slots', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#footer-version')).toHaveText('v1.5.12');
  await expect(page.locator('#tab-mapa')).toContainText('Mapa de Reservas');
  await expect(page.locator('#tab-mapa svg.tab-ico')).toHaveCount(1);
  await expect(page.locator('#tab-contato svg.tab-ico.wa')).toHaveCount(1);
  await expect(page.locator('#tab-gestao')).toContainText('Gestão');
  // v1.5.1 — dois slots identificados (Reservas / Hospedados)
  await expect(page.locator('#upload-label')).toContainText('Reservas');
  await expect(page.locator('#upload-label-hosp')).toContainText('Hospedados');
});

test('Gestão: seções presentes e legenda de chaves + botão "?"', async ({ page }) => {
  await boot(page);
  await page.click('#tab-gestao');
  await expect(page.locator('.gcard h3', { hasText: 'Empresa' })).toBeVisible();
  await expect(page.locator('.gcard h3', { hasText: 'Modelos de Mensagens' })).toBeVisible();
  await expect(page.locator('.gcard h3', { hasText: 'Backup' })).toBeVisible();
  await page.click('.ajuda-btn');
  await expect(page.locator('#ajuda-modal')).toBeVisible();
  await expect(page.locator('#ajuda-modal')).toContainText('[funcionario]');
});

test('Gestão: autocomplete [n sugere [nome] e chip insere chave', async ({ page }) => {
  await boot(page);
  await page.click('#tab-gestao');
  const ta = page.locator('#modelo-verificando-1');
  await ta.click();
  await page.keyboard.type('[n');
  await expect(page.locator('#ac-box')).toBeVisible();
  await expect(page.locator('#ac-box')).toContainText('[nome]');
  await page.keyboard.press('Tab');
  await expect(ta).toHaveValue('[nome]');
  // chip insere outra chave
  await page.locator('#modelo-verificando-2').click();
  await page.locator('#modelo-verificando-2 ~ .chips .chip', { hasText: '[empresa]' }).click();
  await expect(page.locator('#modelo-verificando-2')).toHaveValue('[empresa]');
});

test('Envio: preview substituído, troca de modelo e Editar não altera o modelo salvo', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.evaluate(() => { window.gestaoSetEmpresa('Hotel Gumz'); window.gestaoSetModelo('verificando', 1, 'Segundo modelo: olá [nome]'); });
  await page.click('#tab-contato');
  // habilita o botão de envio definindo um telefone para a reserva amarela 30003
  await page.fill('#fone-30003', '47998765432');
  await page.click('#btn-fone-30003');
  await page.locator('.ct-item[data-nro="30003"] .wa-btn', { hasText: 'Mensagem' }).click();
  await expect(page.locator('#envio-modal')).toBeVisible();
  const prev = page.locator('#envio-preview');
  await expect(prev).toHaveValue(/Carla Amarela/); // v1.4.0 — [nome] em formato de nome próprio
  await expect(prev).toHaveValue(/Hotel Gumz/);
  await expect(prev).not.toHaveValue(/\[nome\]/);
  // troca para Modelo 2
  await page.locator('.envio-mbtn', { hasText: 'Modelo 2' }).click();
  await expect(prev).toHaveValue('Segundo modelo: olá Carla Amarela');
  // Editar só este envio
  await page.click('#envio-editar');
  await expect(prev).not.toHaveAttribute('readonly', '');
  await prev.fill('TEXTO EDITADO SÓ AQUI');
  const modeloSalvo = await page.evaluate(() => window.getGestaoConfig().modelos.verificando[1]);
  expect(modeloSalvo).toBe('Segundo modelo: olá [nome]');
});

test('mapa renderiza seções e reservas após importar', async ({ page }) => {
  await boot(page);
  await importar(page);
  await expect(page.locator('.secao-titulo', { hasText: 'Pequenos' })).toBeVisible();
  await expect(page.locator('.secao-titulo', { hasText: 'Grandes' })).toBeVisible();
  expect(await page.locator('.cell-span').count()).toBeGreaterThanOrEqual(3);
});

test('check-in no passado renderiza com borda cortada (cortado-esq)', async ({ page }) => {
  await boot(page);
  await importar(page);
  expect(await page.locator('.cell-span.cortado-esq').count()).toBeGreaterThanOrEqual(1);
});

test('clicar no nº PMS dispara feedback de cópia (toast)', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.click('#tab-contato');
  await page.locator('.ct-badge.pms.copyable').first().click();
  await expect(page.locator('#copy-toast')).toHaveClass(/show/);
  await expect(page.locator('#copy-toast')).toContainText('Copiado');
});

test('clicar no nº OTA dispara feedback de cópia (toast)', async ({ page }) => {
  await boot(page);
  await importar(page);
  // v1.5.5 (6.4): a fila do Contato é só "Aguardando" — põe a Booking (OTA) em Aguardando p/ ver o badge OTA.
  await page.evaluate(() => window.salvarStatusManual('30002', 'aguardando'));
  await page.click('#tab-contato');
  await page.locator('.ct-badge.ota.copyable').first().click();
  await expect(page.locator('#copy-toast')).toContainText('Copiado');
});

// v1.5.6 (6.2) — numeração FIXA de cima p/ baixo: o filtro só reordena o conteúdo, NÃO os números.
test('filtro de ordenação NÃO muda os números das vagas (só reordena o conteúdo)', async ({ page }) => {
  await boot(page);
  await importar(page);
  const labelsAntes = await page.locator('.row-label').allTextContents();
  const vagasAntes = await page.locator('.row-cells[data-vaga]').evaluateAll(els => els.map(e => e.dataset.vaga));
  await page.click('#btn-ordem');
  const labelsDepois = await page.locator('.row-label').allTextContents();
  const vagasDepois = await page.locator('.row-cells[data-vaga]').evaluateAll(els => els.map(e => e.dataset.vaga));
  expect(JSON.stringify(labelsAntes)).toBe(JSON.stringify(labelsDepois)); // números fixos
  expect(JSON.stringify(vagasAntes)).not.toBe(JSON.stringify(vagasDepois)); // conteúdo reordenado
  expect(labelsAntes[0]).toBe('P1'); // P1 sempre no topo
  await expect(page.locator('#ordem-label')).toContainText('baixo→cima');
});

test('telefone Confirmar↔Editar bloqueia/desbloqueia o campo', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.click('#tab-contato');
  const item = page.locator('.ct-item').first();
  const nro = await item.getAttribute('data-nro');
  await page.fill(`#fone-${nro}`, '47998765432');
  await page.click(`#btn-fone-${nro}`);
  await expect(page.locator(`#fone-${nro}`)).toHaveAttribute('readonly', '');
  await expect(page.locator(`#btn-fone-${nro}`)).toHaveText('Editar');
  await page.click(`#btn-fone-${nro}`);
  await expect(page.locator(`#fone-${nro}`)).not.toHaveAttribute('readonly', '');
  await expect(page.locator(`#btn-fone-${nro}`)).toHaveText('Confirmar');
});

// helper: arrasta o bloco que contém `texto` para a vaga `vagaAlvo` (ex.: "P5")
async function arrastar(page, texto, vagaAlvo, { soltar = true, passos = 12 } = {}) {
  const src = page.locator('.cell-span', { hasText: texto }).first();
  await src.scrollIntoViewIfNeeded();
  const sb = await src.boundingBox();
  const tgt = page.locator(`.row-cells[data-vaga="${vagaAlvo}"]`);
  const tb = await tgt.boundingBox();
  const startX = sb.x + sb.width / 2, startY = sb.y + sb.height / 2;
  const endX = tb.x + 60, endY = tb.y + tb.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: passos });
  if (soltar) await page.mouse.up();
  return { startX, startY, endX, endY };
}

test('arraste: mover de vaga abre modal; Confirmar reposiciona (✋)', async ({ page }) => {
  await boot(page);
  await importar(page);
  await arrastar(page, 'ANA', 'P5');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await expect(page.locator('#mover-texto')).toContainText('não mudam');
  await page.click('#mover-confirmar');
  const alvo = page.locator('.row-cells[data-vaga="P5"] .cell-span', { hasText: 'ANA' });
  await expect(alvo).toHaveCount(1);
  await expect(alvo).toHaveClass(/tem-ajuste/);
});

test('arraste: Cancelar não muda nada', async ({ page }) => {
  await boot(page);
  await importar(page);
  await arrastar(page, 'ANA', 'P6');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-modal >> text=Cancelar');
  await expect(page.locator('.row-cells[data-vaga="P6"] .cell-span', { hasText: 'ANA' })).toHaveCount(0);
});

test('abaixo do limiar = clique → abre o detalhe (não arrasta)', async ({ page }) => {
  await boot(page);
  await importar(page);
  const src = page.locator('.cell-span', { hasText: 'ANA' }).first();
  const sb = await src.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 3, sb.y + sb.height / 2 + 2, { steps: 2 }); // < 5px
  await page.mouse.up();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await expect(page.locator('#mover-modal')).toBeHidden();
});

test('arraste funciona com ordenação invertida (vaga por identificador)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 }); // mapa inteiro visível (sem scroll)
  await boot(page);
  await importar(page);
  await page.click('#btn-ordem'); // baixo→cima
  await expect(page.locator('#ordem-label')).toContainText('baixo→cima');
  await arrastar(page, 'ANA', 'P9'); // vaga vazia; alvo resolvido por data-vaga, não por índice
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P9"] .cell-span', { hasText: 'ANA' })).toHaveCount(1);
});

test('voltar ao automático remove o ajuste', async ({ page }) => {
  await boot(page);
  await importar(page);
  await arrastar(page, 'ANA', 'P5');
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P5"] .cell-span', { hasText: 'ANA' })).toHaveCount(1);
  // abre detalhe (clique abaixo do limiar) e volta ao automático
  const src = page.locator('.row-cells[data-vaga="P5"] .cell-span', { hasText: 'ANA' });
  const sb = await src.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down(); await page.mouse.move(sb.x + sb.width / 2 + 2, sb.y + sb.height / 2, { steps: 2 }); await page.mouse.up();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await page.click('#detalhe-modal >> text=Voltar ao automático');
  await expect(page.locator('.row-cells[data-vaga="P5"] .cell-span.tem-ajuste')).toHaveCount(0);
});

// ════════ v1.4.0 — novos testes ════════

test('5.2 Contato: clicar fora do nome seleciona; copiar nº não quebra a seleção', async ({ page }) => {
  await boot(page);
  await importar(page);
  // v1.5.5 (6.4): a fila é só "Aguardando" — coloca a 30002 (Booking) em Aguardando p/ ela aparecer.
  await page.evaluate(() => window.salvarStatusManual('30002', 'aguardando'));
  await page.click('#tab-contato');
  const item = page.locator('.ct-item[data-nro="30002"]');
  await item.locator('.ct-meta').click(); // área que não é o nome
  await expect(item).toHaveClass(/active/);
  // copiar o nº PMS funciona (toast) e não derruba a seleção
  await item.locator('.ct-badge.pms.copyable').click();
  await expect(page.locator('#copy-toast')).toContainText('Copiado');
  await expect(item).toHaveClass(/active/);
});

test('5.3/5.4 enviar marca "enviado" e a prancheta registra (data/hora/funcionário)', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { window.gestaoSetEmpresa('Hotel Gumz'); window.gestaoAddFuncionario(); const f = window.getGestaoConfig().funcionarios[0].id; window.gestaoSetFuncNome(f, 'João'); });
  await importar(page);
  await page.click('#tab-contato');
  await page.fill('#fone-30003', '47998765432');
  await page.click('#btn-fone-30003');
  // ainda NÃO enviado (só telefone)
  await expect(page.locator('.ct-item[data-nro="30003"] .status-env')).toHaveCount(0);
  await page.locator('.ct-item[data-nro="30003"] .wa-btn', { hasText: 'Mensagem' }).click();
  await expect(page.locator('#envio-modal')).toBeVisible();
  await page.click('#envio-enviar'); // dispara wa.me → registra envio
  await expect(page.locator('.ct-item[data-nro="30003"] .status-env')).toHaveCount(1);
  // prancheta reflete a reserva selecionada com o registro
  await page.locator('.ct-item[data-nro="30003"]').click();
  await expect(page.locator('#prancheta-contato')).toBeVisible();
  await expect(page.locator('#prancheta-contato .pr-item')).toHaveCount(1);
  await expect(page.locator('#prancheta-contato')).toContainText('João');
});

test('5.5/5.4 detalhe: copiar nº PMS/OTA + prancheta no canto inferior direito', async ({ page }) => {
  await boot(page);
  await importar(page);
  // abre o detalhe da reserva Booking (tem OTA) por clique abaixo do limiar
  const src = page.locator('.cell-span', { hasText: 'BRUNO' }).first();
  await src.scrollIntoViewIfNeeded();
  const sb = await src.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 2, sb.y + sb.height / 2, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await expect(page.locator('#detalhe-prancheta')).toBeVisible();
  // copiar nº PMS
  await page.locator('#detalhe-corpo .copyable', { hasText: '#30002' }).click();
  await expect(page.locator('#copy-toast')).toContainText('Copiado');
  // copiar OTA
  await page.locator('#detalhe-corpo .copyable', { hasText: '6093516736' }).click(); // v1.5.9: nº da OTA, não o localizador
  await expect(page.locator('#copy-toast')).toContainText('Copiado');
});

test('5.6 pan: arrastar o FUNDO move o mapa nas duas direções; bloco ainda move de vaga', async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 680 }); // força overflow horiz. e vert. (altura p/ P5 ficar visível após o cabeçalho de 2 slots)
  await boot(page);
  await importar(page);
  // estado inicial de scroll
  const before = await page.evaluate(() => ({ x: document.getElementById('mapa-wrapper').scrollLeft, y: (document.scrollingElement || document.documentElement).scrollTop }));
  // arrasta o FUNDO (uma célula vazia, longe de qualquer bloco) p/ cima e p/ a esquerda.
  // Obs.: o wrapper tem overflow-y:visible, então seu bbox é a altura TOTAL do mapa — usar
  // coordenadas DENTRO do viewport (não o canto do bbox, que fica fora da tela).
  const wb = await page.locator('#mapa-wrapper').boundingBox();
  const sx = Math.min(wb.x + wb.width - 50, 700), sy = wb.y + 130;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx - 160, sy - 90, { steps: 12 });
  await page.mouse.up();
  const after = await page.evaluate(() => ({ x: document.getElementById('mapa-wrapper').scrollLeft, y: (document.scrollingElement || document.documentElement).scrollTop }));
  expect(after.x).toBeGreaterThan(before.x); // pan horizontal
  expect(after.y).toBeGreaterThan(before.y); // pan vertical
  // arrastar um BLOCO continua disparando o fluxo de mover vaga (v1.3.0)
  await arrastar(page, 'ANA', 'P5');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P5"] .cell-span', { hasText: 'ANA' })).toHaveCount(1);
});

// ════════ v1.5.0 — status manual (Parte A) + arraste no overbooking (Parte D) ════════

test('A: status no Contato → "Sem garagem" tira do mapa; checkbox mostra a área; voltar retorna', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  await boot(page);
  await importar(page);
  await page.click('#tab-contato');
  await page.waitForSelector('.ct-item');
  // v1.5.5 (6.4): a fila é só "Aguardando" — usa a CARLA (30003, amarela), que está na fila.
  const sel = page.locator('.ct-item[data-nro="30003"] .status-sel');
  await expect(sel).toHaveCount(1);
  await sel.selectOption('sem_garagem');
  // some do mapa
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'CARLA AMARELA' })).toHaveCount(0);
  // área "Sem garagem (manual)" oculta até ligar o checkbox
  await page.click('#tab-mapa');
  await expect(page.locator('.secao-semgar')).toHaveCount(0);
  await page.check('#chk-semgar');
  await expect(page.locator('.secao-semgar')).toContainText('CARLA AMARELA');
  // voltar status (confirmado) → reserva retorna ao mapa
  await page.locator('.secao-semgar .status-sel').selectOption('confirmado');
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'CARLA AMARELA' })).toHaveCount(1);
});

test('A: editar status no detalhe e divergência com o PMS sinalizada', async ({ page }) => {
  await boot(page);
  await importar(page);
  // abre o detalhe da CARLA (amarela) por clique abaixo do limiar
  const src = page.locator('.cell-span', { hasText: 'CARLA AMARELA' }).first();
  const sb = await src.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 2, sb.y + sb.height / 2 + 2, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  const sel = page.locator('#detalhe-corpo .status-sel');
  await expect(sel).toHaveCount(1);
  await sel.selectOption('confirmado'); // amarelo→confirmado diverge do PDF
  // reabre o detalhe para ver a divergência
  await page.locator('#detalhe-acoes >> text=Fechar').click();
  const src2 = page.locator('.cell-span', { hasText: 'CARLA AMARELA' }).first();
  const sb2 = await src2.boundingBox();
  await page.mouse.move(sb2.x + sb2.width / 2, sb2.y + sb2.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb2.x + sb2.width / 2 + 2, sb2.y + sb2.height / 2 + 2, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#detalhe-corpo .pms-diverg-badge')).toContainText('PMS ainda não atualizado');
});

test('D: arrastar bloco de vaga → overbooking (fixa) e overbooking → vaga (reposiciona)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2600 });
  await boot(page);
  await importar(page);
  // semeia um bloco no overbooking p/ existir o alvo de drop (organização visual)
  await page.evaluate(() => window.salvarAjuste('30002', 'OVERBOOKING'));
  await page.waitForSelector('.row-cells[data-vaga="OVERBOOKING"] .cell-span');
  // arrasta ANA (vaga) → área de overbooking
  await arrastar(page, 'ANA', 'OVERBOOKING');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await expect(page.locator('#mover-texto')).toContainText('OVERBOOKING');
  await expect(page.locator('#mover-texto')).toContainText('não altera status');
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="OVERBOOKING"] .cell-span', { hasText: 'ANA PEQUENA' })).toHaveCount(1);
  // arrasta BRUNO (overbooking) → vaga P5
  await arrastar(page, 'BRUNO', 'P5');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await expect(page.locator('#mover-texto')).toContainText('vaga P5'); // v1.5.3 — texto focado no destino
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P5"] .cell-span', { hasText: 'BRUNO' })).toHaveCount(1);
});

test('D: Cancelar o arraste p/ overbooking não muda nada', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2600 });
  await boot(page);
  await importar(page);
  await page.evaluate(() => window.salvarAjuste('30002', 'OVERBOOKING'));
  await page.waitForSelector('.row-cells[data-vaga="OVERBOOKING"] .cell-span');
  await arrastar(page, 'ANA', 'OVERBOOKING');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-modal >> text=Cancelar');
  await expect(page.locator('.row-cells[data-vaga="OVERBOOKING"] .cell-span', { hasText: 'ANA PEQUENA' })).toHaveCount(0);
});

// ════════ v1.5.1 — 2º DOCUMENTO (Comandas/Hospedados) ════════

test('v1.5.1 subir comandas → hospedados no mapa (visual próprio, vaga por tipo) + emissão no slot', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  await boot(page);
  await importarComandas(page);
  // hospedados renderizados com visual próprio (classe .hospedado)
  await expect(page.locator('#mapa-container .cell-span.hospedado', { hasText: 'HOSPEDE CARRO' })).toHaveCount(1);
  await expect(page.locator('#mapa-container .cell-span.hospedado', { hasText: 'HOSPEDE GRANDE' })).toHaveCount(1);
  // camionete (G) na seção Grande
  const gVagas = page.locator('.row-cells[data-vaga^="G"] .cell-span', { hasText: 'HOSPEDE GRANDE' });
  await expect(gVagas).toHaveCount(1);
  // legenda inclui Hospedado
  await expect(page.locator('.legenda')).toContainText('Hospedado');
});

test('v1.5.1 arrastar hospedado e "marcar saída" → vai para Sem garagem (manual)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await boot(page);
  await importarComandas(page);
  // arrasta o hospedado carro para a vaga P8
  await arrastar(page, 'HOSPEDE CARRO', 'P8');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P8"] .cell-span', { hasText: 'HOSPEDE CARRO' })).toHaveCount(1);
  // abre o detalhe (clique abaixo do limiar) e marca saída
  const src = page.locator('.cell-span', { hasText: 'HOSPEDE CARRO' }).first();
  const sb = await src.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 2, sb.y + sb.height / 2 + 2, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await page.locator('#detalhe-corpo .status-sel').selectOption('sem_garagem');
  await page.evaluate(() => window.fecharDetalhe()); // fecha o modal antes de mexer no mapa
  // some do mapa
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'HOSPEDE CARRO' })).toHaveCount(0);
  // aparece na área Sem garagem (manual)
  await page.check('#chk-semgar');
  await expect(page.locator('.secao-semgar')).toContainText('HOSPEDE CARRO');
});

test('v1.5.1 documento mais antigo é recusado; arquivo sem info não gera + avisa; reimport de um slot não apaga o outro', async ({ page }) => {
  await boot(page);
  // aplica reservas + comandas (emissão 2000)
  await page.evaluate(async ({ res, com }) => {
    await window.aplicarUploadReservas(res, 2000, { nomeArquivo: 'r.pdf', dataHoraUpload: Date.now() });
    await window.aplicarUploadHospedados(com, 2000, { nomeArquivo: 'c.pdf', dataHoraUpload: Date.now() });
  }, { res: montarPDF(), com: montarComandas() });
  await page.waitForSelector('.cell-span.hospedado');
  const hospAntes = await page.evaluate(() => window.hospedadosNoPeriodo().length);
  // documento de comandas MAIS ANTIGO (emissão 1000) → recusado, mantém o atual + mensagem de aviso
  const r = await page.evaluate(async (com) => window.aplicarUploadHospedados(com, 1000, { nomeArquivo: 'antigo.pdf', dataHoraUpload: Date.now() }), montarComandas([blocoComanda('900', 'SO UM', dias(0), dias(3), '', 'CARRO DE PASSEIO')]));
  expect(r.status).toBe('recusado_antigo');
  expect(r.msg).toContain('mais antigo');
  expect(await page.evaluate(() => window.hospedadosNoPeriodo().length)).toBe(hospAntes);
  // arquivo SEM as infos no slot de comandas → não gera + aviso
  const r2 = await page.evaluate(async () => window.aplicarUploadHospedados('documento aleatorio sem estrutura', 5000, { nomeArquivo: 'x.pdf', dataHoraUpload: Date.now() }));
  expect(r2.status).toBe('invalido');
  expect(r2.msg).toContain('não conferem');
  // reimport SÓ das reservas não apaga hospedados
  const resCount = await page.evaluate(() => window.hospedadosNoPeriodo().length);
  await page.evaluate(async (res) => window.aplicarUploadReservas(res, 3000, { nomeArquivo: 'r2.pdf', dataHoraUpload: Date.now() }), montarPDF());
  expect(await page.evaluate(() => window.hospedadosNoPeriodo().length)).toBe(resCount);
});

test('v1.5.1.1 [real] Comandas de amostras/ → hospedados (pendente até haver amostra)', async ({ page }) => {
  const pdfs = acharAmostras(/comanda/i);
  test.skip(pdfs.length === 0, 'Sem PDF de Comandas em amostras/ — validação com o real fica pendente das amostras.');
  const avisos = [];
  page.on('dialog', d => { avisos.push(d.message()); d.accept(); });
  await boot(page);
  await page.setInputFiles('#file-input-hosp', pdfs[0]);
  // parsing/import independem da janela de datas: confere o store direto. O import é assíncrono e
  // RECONSTRÓI o store (limpa→repopula); usa expect.poll (aguarda o callback async e repete) — um
  // waitForFunction(async ...) resolveria de imediato no Promise truthy e leria o store ainda vazio.
  await expect.poll(async () => page.evaluate(async () => (await window.dbGetAll('hospedados')).length),
    { timeout: 20000, intervals: [200, 300, 500, 500, 1000] }).toBeGreaterThan(0);
  const n = await page.evaluate(async () => (await window.dbGetAll('hospedados')).length);
  console.log(`[amostra real] hospedados extraídos: ${n}`);
  expect(n).toBeGreaterThan(0);
  expect(avisos.join(' ')).not.toContain('não conferem'); // não recusou o comandas real
});

test('v1.5.1.1 [real] Reservas de amostras/ → sem regressão (pendente até haver amostra)', async ({ page }) => {
  const pdfs = acharAmostras(/reserva|listagem/i);
  test.skip(pdfs.length === 0, 'Sem PDF de Reservas em amostras/ — validação com o real fica pendente das amostras.');
  await boot(page);
  await page.setInputFiles('#file-input', pdfs[0]);
  // v1.5.8 — a amostra é de uma data FIXA (10/jul): a janela padrão (hoje+30) deixa de mostrá-la com o
  // passar do calendário (a v1.5.7 falhava igual em out/2026). Espera a importação e enquadra o período
  // nas datas da própria amostra (o filtro é só visualização — v1.5.8 B).
  await expect.poll(async () => page.evaluate(async () => (await window.dbGetAll('reservas')).length),
    { timeout: 20000, intervals: [200, 300, 500, 1000] }).toBeGreaterThan(0);
  await page.evaluate(() => {
    const rs = window.conjuntoCompleto();
    window.setRange(new Date(Math.min(...rs.map(r => +r.entrada))), new Date(Math.max(...rs.map(r => +r.saida))));
  });
  await page.waitForSelector('.cell-span', { timeout: 15000 });
  const n = await page.evaluate(() => document.querySelectorAll('#mapa-container .cell-span').length);
  expect(n).toBeGreaterThan(0);
  // v1.5.6 (6.3) — multi-carro/homônimos não viram "duplicata". Com o relatório INTEIRO à vista, o único
  // sinal é o caso CONHECIDO da regra (inalterada) da v1.5.6: #27316 = 2 quartos (APF/TST) ainda SEM apto
  // atribuído ("-") → mesmo nº+apto+carro → sinaliza (v1.5.7 sinaliza igual nesse período). Registrado.
  // v1.5.9 (G) — a #27316 (2 quartos APF/TST ainda sem apto) passou a ser distinguida pela linha do
  // relatório: o relatório real fica SEM nenhuma possível duplicata.
  const dupNros = await page.evaluate(() => [...new Set([...document.querySelectorAll('#mapa-container .cell-span.tem-dup')].map(s => s.dataset.nro))]);
  expect(dupNros).toEqual([]);
  // v1.5.9 (A) — Nº OTA nunca é o localizador; toda reserva com "Origem (…):" tem o número.
  const ota = await page.evaluate(() => {
    const rs = window.conjuntoCompleto().filter(r => !r.ehHospedado);
    return { loc: rs.filter(r => /ID\d/.test(r.nroOTA || '')).length, comCanal: rs.filter(r => r.canalOTA).length, comCanalSemNro: rs.filter(r => r.canalOTA && !r.nroOTA).length };
  });
  console.log(`[amostra real] carros com Origem: ${ota.comCanal}; localizador como Nº OTA: ${ota.loc}`);
  expect(ota.loc).toBe(0);
  expect(ota.comCanal).toBeGreaterThan(0);
  expect(ota.comCanalSemNro).toBe(0);
  // v1.5.8 (B) — a alocação do relatório real não tem NENHUMA sobreposição (invariante).
  expect(await page.evaluate(() => window.verificarSobreposicoes(window.getUltimaAlocacao()).length)).toBe(0);
});

test('v1.5.4 (5.2) fim do laranja: Carro 01/02 no bloco, cores pelo status, sem 👥', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await boot(page);
  await page.evaluate(() => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(4);
    const b = (nro, apto, obs, nome) => `${fb(ent)} ${fs(sai)} 1 2 ${apto} ABC ${nro} H\nWHATSAPP\nObs do Apto: ${obs}\nHóspedes :\n${nome}\n${nome}\nDesbravador Software`;
    // mesma reserva (50002) em 2 aptos: um confirmado (azul), outro aguardando (amarelo).
    const txt = [b('50001', '201', 'VERIFICAR INTERESSE', 'ANA AMARELA'), b('50002', '202', 'GARAGEM PEQUENO', 'GRUPO A'), b('50002', '203', 'VERIFICAR INTERESSE', 'GRUPO B')].join('\n');
    return window.importarPDF(window.parsear(txt));
  });
  await page.waitForSelector('.cell-span');
  // NADA laranja sobra
  await expect(page.locator('.cell-span.laranja')).toHaveCount(0);
  await expect(page.locator('.grupo-ico')).toHaveCount(0);
  // "Carro 01" e "Carro 02" DENTRO dos blocos da mesma reserva
  await expect(page.locator('.cell-span', { hasText: 'Carro 01' })).toHaveCount(1);
  await expect(page.locator('.cell-span', { hasText: 'Carro 02' })).toHaveCount(1);
  // status diferentes → cores diferentes: há bloco azul e bloco amarelo
  const info = await page.evaluate(() => {
    const g = el => el ? getComputedStyle(el).borderTopColor : null;
    return { az: g(document.querySelector('.cell-span.azul')), am: g(document.querySelector('.cell-span.amarelo')) };
  });
  expect(info.az).not.toBeNull();
  expect(info.am).not.toBeNull();
  expect(info.az).not.toBe(info.am);
});

test('v1.5.2 aviso de overbooking informa o período', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(2);
    const blocos = [];
    for (let i = 0; i < 35; i++) blocos.push(`${fb(ent)} ${fs(sai)} 1 2 ${800 + i} ABC ${43000 + i} H\nWHATSAPP\nObs do Apto: VERIFICAR\nHóspedes :\nH ${i}\nH ${i}\nDesbravador Software`);
    return window.importarPDF(window.parsear(blocos.join('\n')));
  });
  await page.waitForSelector('.cell-span');
  await expect(page.locator('#alert-over')).toBeVisible();
  await expect(page.locator('#alert-over')).toContainText('Overbooking em');
});

test('v1.5.2 obs "SEM DISPONIBILIDADE DE GARAGEM" → fora do mapa + aviso; nomes aparecem', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(4);
    const b = (nro, apto, obs, nome) => `${fb(ent)} ${fs(sai)} 1 2 ${apto} ABC ${nro} H\nWHATSAPP\nObs do Apto: ${obs}\nHóspedes :\n${nome}\n${nome}\nDesbravador Software`;
    const txt = [b('51001', '301', 'GARAGEM PEQUENO', 'JOANA NORMAL'), b('51002', '302', 'SEM DISPONIBILIDADE DE GARAGEM', 'PEDRO SEMVAGA')].join('\n');
    return window.importarPDF(window.parsear(txt));
  });
  await page.waitForSelector('.cell-span');
  await expect(page.locator('.cell-span', { hasText: 'JOANA NORMAL' })).toHaveCount(1); // nome aparece
  await expect(page.locator('.cell-span', { hasText: 'PEDRO SEMVAGA' })).toHaveCount(0); // fora do mapa
  await expect(page.locator('#avisos')).toContainText('indisponibilidade');
  await page.check('#chk-semgar');
  await expect(page.locator('.secao-semgar')).toContainText('PEDRO SEMVAGA');
});

// ════════ v1.5.3 — ferramentas ════════
function motoPDF() {
  const ent = dias(0), sai = dias(4);
  const b = (nro, apto, nome) => `${fmtBloco(ent)} ${fmtSai(sai)} 1 2 ${apto} ABC ${nro} H\nWHATSAPP\nObs do Apto: GARAGEM MOTO\nHóspedes :\n${nome}\n${nome}\nDesbravador Software`;
  return [b('60001', '101', 'MOTO UM'), b('60003', '103', 'MOTO SOLO')].join('\n');
}

test('v1.5.3 moto arrastável para vaga de carro (P6)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  await boot(page);
  await page.evaluate((txt) => window.importarPDF(window.parsear(txt)), motoPDF());
  await page.waitForSelector('.cell-span.moto-c');
  await arrastar(page, 'MOTO SOLO', 'P6');
  await expect(page.locator('#mover-modal')).toBeVisible();
  await expect(page.locator('#mover-texto')).toContainText('moto');
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P6"] .cell-span', { hasText: 'MOTO SOLO' })).toHaveCount(1);
});

test('v1.5.3 busca destaca, conta e escurece; limpar remove', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.fill('#busca-input', 'CARLA');
  await expect(page.locator('#mapa-wrapper')).toHaveClass(/busca-ativa/);
  await expect(page.locator('.cell-span.busca-atual')).toHaveCount(1);
  await expect(page.locator('#busca-info')).toContainText('1 de');
  await page.click('#busca-clear');
  await expect(page.locator('#mapa-wrapper')).not.toHaveClass(/busca-ativa/);
});

test('v1.5.3 adicionar reserva manual pelo formulário → aparece no mapa (✍️)', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.click('.btn-add');
  await expect(page.locator('#add-modal')).toBeVisible();
  const iso = (n) => { const d = dias(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  await page.fill('#add-nome', 'MANUAL TESTE');
  await page.fill('#add-entrada', iso(0));
  await page.fill('#add-saida', iso(3));
  await page.selectOption('#add-tipo', 'P');
  await page.fill('#add-apto', '999');
  await page.click('#add-modal button:has-text("Adicionar")');
  await expect(page.locator('.cell-span', { hasText: 'MANUAL TESTE' })).toHaveCount(1);
  await expect(page.locator('.cell-span .manual-ico').first()).toBeVisible();
});

test('v1.5.3 reserva manual que não cabe → oferece vaga extra; extra aparece', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2600 });
  await boot(page);
  // lota TODAS as vagas (18 P + 14 G = 32) com carros no mesmo período
  await page.evaluate(() => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(3);
    const blocos = [];
    for (let i = 0; i < 32; i++) blocos.push(`${fb(ent)} ${fs(sai)} 1 2 ${200 + i} ABC ${70000 + i} H\nWHATSAPP\nObs do Apto: GARAGEM GRANDE\nHóspedes :\nLOTA ${i}\nLOTA ${i}\nDesbravador Software`);
    return window.importarPDF(window.parsear(blocos.join('\n')));
  });
  await page.waitForSelector('.cell-span');
  const iso = (n) => { const d = dias(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  await page.click('.btn-add');
  await page.fill('#add-nome', 'NAO COUBE');
  await page.fill('#add-entrada', iso(0));
  await page.fill('#add-saida', iso(3));
  await page.selectOption('#add-tipo', 'G');
  await page.click('#add-modal button:has-text("Adicionar")');
  await expect(page.locator('#extra-modal')).toBeVisible();
  await expect(page.locator('#extra-texto')).toContainText('vaga extra');
  await page.click('#extra-confirmar');
  await expect(page.locator('.secao-extra')).toContainText('NAO COUBE');
});

test('v1.5.3 painel de edições manuais lista adições e status', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.evaluate(async () => {
    await window.salvarStatusManual('30003', 'sem_garagem');
    const rec = window.montarReservaManual({ nome: 'ADD PANEL', tipo: 'P', entrada: new Date(), saida: new Date(Date.now() + 3 * 864e5) }, { funcionario: 'Doug', dataHora: new Date().toISOString() });
    await window.salvarReservaManual(rec);
  });
  await page.click('text=✍️ Edições');
  await expect(page.locator('#edicoes-modal')).toBeVisible();
  await expect(page.locator('#edicoes-corpo')).toContainText('Reserva adicionada');
  await expect(page.locator('#edicoes-corpo')).toContainText('Sem garagem');
});

test('screenshots do mapa, contato e gestão (v1.5.4)', async ({ page }) => {
  await boot(page);
  await importar(page);
  await importarComandas(page);
  await page.screenshot({ path: path.join(os.homedir(), 'Desktop', 'v1.5.4-mapa.png'), fullPage: true });
  await page.click('#tab-contato');
  await page.waitForSelector('.ct-item');
  await page.screenshot({ path: path.join(os.homedir(), 'Desktop', 'v1.5.4-contato.png'), fullPage: true });
  await page.click('#tab-gestao');
  await page.waitForSelector('.gestao-wrap');
  await page.screenshot({ path: path.join(os.homedir(), 'Desktop', 'v1.5.4-gestao.png'), fullPage: true });
});

// ════════ v1.5.4 — checkbox editadas, vaga extra pelo status, destaque persistente ════════

test('v1.5.4 (5.3) checkbox renomeado; área lista incluída manual (segue no mapa) + status', async ({ page }) => {
  await boot(page);
  await importar(page);
  await expect(page.locator('.chk-semgar')).toContainText('editadas manualmente');
  // status manual + reserva incluída manualmente
  await page.evaluate(async () => {
    await window.salvarStatusManual('30001', 'confirmado');
    const rec = window.montarReservaManual({ nome: 'INCLUI MANUAL', tipo: 'P', entrada: new Date(), saida: new Date(Date.now() + 3 * 864e5), apto: '888' }, { funcionario: 'Doug', dataHora: new Date().toISOString() });
    await window.salvarReservaManual(rec);
  });
  await page.check('#chk-semgar');
  const area = page.locator('.secao-semgar');
  await expect(area).toContainText('Editadas manualmente');
  await expect(area).toContainText('INCLUI MANUAL');
  await expect(area).toContainText('Incluída manualmente');
  await expect(area).toContainText('no mapa'); // adicionada manualmente CONTINUA no mapa
  // a incluída manualmente também aparece no mapa
  await expect(page.locator('.cell-span', { hasText: 'INCLUI MANUAL' })).toHaveCount(1);
});

test('v1.5.4 (5.4) VIA DE ACESSO: "Vaga extra" no menu de status de reserva em overbooking (sem extra em uso)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2600 });
  await boot(page);
  // lota 32 vagas + 1 excedente → overbooking, com NENHUMA vaga extra em uso
  await page.evaluate(() => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(3);
    const blocos = [];
    for (let i = 0; i < 33; i++) blocos.push(`${fb(ent)} ${fs(sai)} 1 2 ${200 + i} ABC ${71000 + i} H\nWHATSAPP\nObs do Apto: GARAGEM GRANDE\nHóspedes :\nOVER ${i}\nOVER ${i}\nDesbravador Software`);
    return window.importarPDF(window.parsear(blocos.join('\n')));
  });
  await page.waitForSelector('.secao-titulo:has-text("Overbooking")');
  // nenhuma seção de vaga extra ainda (nenhuma em uso)
  await expect(page.locator('.secao-extra')).toHaveCount(0);
  // abre o detalhe de uma reserva em overbooking (na seção de overbooking)
  const overCell = page.locator('.secao-bloco', { has: page.locator('.secao-titulo:has-text("Overbooking")') }).locator('.cell-span').first();
  await overCell.click();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  // a opção "Vaga extra" está ALCANÇÁVEL no menu de status mesmo sem nenhuma extra em uso
  await expect(page.locator('#detalhe-modal .status-sel option', { hasText: 'Vaga extra' })).toHaveCount(1);
  // escolhê-la coloca a reserva na vaga extra (seção aparece) sem virar "sem garagem"
  await page.locator('#detalhe-modal .status-sel').selectOption('__extra__');
  await expect(page.locator('.secao-extra')).toContainText('OVER');
});

test('v1.5.4 (5.5) destaque persiste após fechar o detalhe; pan NÃO limpa; clique no vazio limpa', async ({ page }) => {
  await boot(page);
  await importar(page);
  const alvo = page.locator('.cell-span', { hasText: 'ANA PEQUENA' }).first();
  await alvo.click();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  // fecha o detalhe → destaque PERMANECE
  await page.click('#detalhe-modal .btn-primary:has-text("Fechar")');
  await expect(page.locator('#detalhe-modal')).toBeHidden();
  await expect(page.locator('.cell-span.destaque-clique')).toHaveCount(1);
  await expect(page.locator('.cell-span.destaque-clique')).toContainText('ANA PEQUENA');
  // arrastar o fundo (pan) NÃO limpa o destaque
  const wrap = page.locator('#mapa-wrapper');
  const box = await wrap.boundingBox();
  await page.mouse.move(box.x + box.width - 40, box.y + box.height - 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + box.height - 20, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('.cell-span.destaque-clique')).toHaveCount(1);
  // clicar em OUTRA reserva move o destaque (só uma)
  await page.locator('.cell-span', { hasText: 'BRUNO GRANDE' }).first().click();
  await page.click('#detalhe-modal .btn-primary:has-text("Fechar")');
  await expect(page.locator('.cell-span.destaque-clique')).toHaveCount(1);
  await expect(page.locator('.cell-span.destaque-clique')).toContainText('BRUNO GRANDE');
});

/* ════════════════════════ v1.5.5 ════════════════════════ */
const snapMapa = (page) => page.evaluate(() => { const m = {}; document.querySelectorAll('#mapa-container .cell-span[data-nro]').forEach(s => { const wr = s.closest('[data-vaga]'); if (wr && s.dataset.nro) m[s.dataset.nro] = wr.dataset.vaga; }); return m; });

test('v1.5.5 (6.2) CENTRAL: arrastar 1 p/ vaga livre não move NENHUMA outra (snapshot antes×depois)', async ({ page }) => {
  await boot(page);
  await importar(page);
  const antes = await snapMapa(page);
  const usadas = new Set(Object.values(antes));
  let livre = null; for (let k = 1; k <= 18; k++) { if (!usadas.has('P' + k)) { livre = 'P' + k; break; } }
  expect(livre).toBeTruthy();
  await arrastar(page, 'ANA PEQUENA', livre);
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-confirmar');
  await expect(page.locator(`.row-cells[data-vaga="${livre}"] .cell-span`, { hasText: 'ANA PEQUENA' })).toHaveCount(1);
  const depois = await snapMapa(page);
  expect(depois['30001']).toBe(livre); // ANA moveu
  for (const nro of Object.keys(antes)) { if (nro !== '30001') expect(depois[nro], nro + ' não pode se mover').toBe(antes[nro]); }
});

test('v1.5.5 (6.2) soltar EM CIMA de outra: só a conflitante reacomoda; as demais ficam', async ({ page }) => {
  await boot(page);
  await importar(page);
  const antes = await snapMapa(page);
  const vagaCarla = antes['30003']; // vaga da CARLA (amarela, P), que sobrepõe o período da ANA
  expect(vagaCarla && /^P\d+$/.test(vagaCarla)).toBeTruthy();
  await arrastar(page, 'ANA PEQUENA', vagaCarla); // solta ANA em cima da CARLA
  await expect(page.locator('#mover-modal')).toBeVisible();
  await expect(page.locator('#mover-conflito')).toBeVisible(); // avisa o conflito
  await page.click('#mover-confirmar');
  // aguarda o re-render (o handler é assíncrono) — ANA assume a vaga da CARLA
  await expect(page.locator(`.row-cells[data-vaga="${vagaCarla}"] .cell-span`, { hasText: 'ANA PEQUENA' })).toHaveCount(1);
  const depois = await snapMapa(page);
  expect(depois['30001']).toBe(vagaCarla);            // ANA assume a vaga
  expect(depois['30003']).not.toBe(vagaCarla);        // CARLA (conflitante) reacomodou
  expect(depois['30002']).toBe(antes['30002']);       // BRUNO (não envolvido) intacto
  expect(depois['30004']).toBe(antes['30004']);       // DAVI (não envolvido) intacto
});

test('v1.5.5 (6.3) seletor de status do detalhe visível por inteiro (janela baixa / mobile)', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 560 });
  await boot(page);
  await importar(page);
  await page.locator('.cell-span', { hasText: 'CARLA AMARELA' }).first().click();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  const card = page.locator('#detalhe-modal .modal-card');
  const cb = await card.boundingBox();
  expect(cb.height).toBeLessThanOrEqual(page.viewportSize().height); // card cabe na viewport (não estoura)
  const sel = page.locator('#detalhe-corpo .status-sel');
  await expect(sel).toHaveCount(1);
  await sel.scrollIntoViewIfNeeded();
  await expect(sel).toBeInViewport();                 // rolou por dentro e ficou visível (não cortado)
  await sel.selectOption('confirmado');               // e é utilizável
});

test('v1.5.5 (6.8) fila do Contato: só Aguardando → colar telefone → WhatsApp SEM 55 → contatado', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => { window.gestaoSetEmpresa('Hotel Gumz'); window.gestaoAddFuncionario(); const f = window.getGestaoConfig().funcionarios[0].id; window.gestaoSetFuncNome(f, 'Doug'); });
  await importar(page);
  await page.click('#tab-contato');
  // só Aguardando na fila: CARLA (amarela) presente; confirmadas fora
  await expect(page.locator('.ct-item[data-nro="30003"]')).toHaveCount(1);
  await expect(page.locator('.ct-item[data-nro="30001"]')).toHaveCount(0);
  // sem telefone → botão "Abrir WhatsApp" desabilitado
  await expect(page.locator('.ct-item[data-nro="30003"] .wa-btn.disabled')).toHaveCount(1);
  // cola número internacional (com +) e confirma
  await page.fill('#fone-30003', '+1 347 555 1234');
  await page.click('#btn-fone-30003');
  // mensagem montada pela Gestão + link wa.me com os dígitos como vieram (NUNCA injeta 55)
  await page.locator('.ct-item[data-nro="30003"] .wa-btn', { hasText: 'Mensagem' }).click();
  await expect(page.locator('#envio-modal')).toBeVisible();
  const href = await page.locator('#envio-enviar').getAttribute('href');
  expect(href).toContain('wa.me/13475551234');
  expect(href).not.toContain('5513475551234');
  // dispara → registra envio → linha marcada "contatado" (reenvio segue permitido)
  await page.click('#envio-enviar');
  await expect(page.locator('.ct-item[data-nro="30003"]')).toHaveClass(/enviado/);
  await expect(page.locator('.ct-item[data-nro="30003"] .status-env')).toContainText('contatado');
});

/* ════════════════════════ v1.5.6 ════════════════════════ */
test('v1.5.6 (6.1) hospedado em overbooking → detalhe oferece vaga extra; mover mantém hospedado', async ({ page }) => {
  await boot(page);
  await importarComandas(page);
  // força o hospedado para overbooking (mesma via de um auto-overbooking)
  const nro = await page.evaluate(() => {
    const h = window.conjuntoAtivo().find(r => r.ehHospedado);
    return h ? String(h.nro) : null;
  });
  expect(nro).toBeTruthy();
  await page.evaluate(async (n) => { await window.salvarAjuste(n, 'OVERBOOKING'); }, nro);
  // abre o detalhe do hospedado em overbooking
  await page.evaluate((n) => { window.abrirDetalheReserva(window.conjuntoAtivo().find(r => String(r.nro) === n)); }, nro);
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  const sel = page.locator('#detalhe-corpo .status-sel');
  await expect(sel).toContainText('Vaga extra');
  await expect(sel).toContainText('Na garagem');
  // escolhe a vaga extra → posição muda, status permanece hospedado
  const valExtra = await sel.locator('option', { hasText: 'Vaga extra' }).getAttribute('value');
  await sel.selectOption(valExtra);
  const aj = await page.evaluate(async (n) => (await window.dbGetAll('ajustes')).find(a => String(a.nro) === n), nro);
  expect(aj.vagaIdManual).toMatch(/^EXTRA/);
  expect(aj.statusManual == null || aj.statusManual === 'confirmado').toBeTruthy();
});

function mkDupPDF() {
  const hoje = dias(0), maisTarde = dias(4);
  return [
    bloco('90001', hoje, maisTarde, '701', 'WHATSAPP', 'GARAGEM PEQUENO', 'DUP UM'),
    bloco('90001', hoje, maisTarde, '701', 'WHATSAPP', 'GARAGEM PEQUENO', 'DUP UM'),
  ].join('\n');
}
test('v1.5.6 (6.3) duplicata: selo nos 2 → clicar isola o par → x dispensa os 2 → reimport reproduz', async ({ page }) => {
  await boot(page);
  await page.evaluate(async (txt) => { await window.importarPDF(window.parsear(txt)); }, mkDupPDF());
  await page.waitForSelector('#mapa-container .dup-badge');
  await expect(page.locator('#mapa-container .dup-badge')).toHaveCount(2); // selo nos dois blocos
  // clicar no selo isola o par (escurece o resto)
  // canto esquerdo do selo (o ⧉): com a fonte substituta o centro pode cair no ✕, que dispensa o par
  await page.locator('#mapa-container .dup-badge').first().click({ position: { x: 3, y: 7 } });
  await expect(page.locator('#mapa-wrapper.dup-isolando')).toHaveCount(1);
  await expect(page.locator('.cell-span.dup-foco')).toHaveCount(2);
  // clicar no fundo (rótulo de vaga — não é bloco) volta à visão normal
  await page.locator('#mapa-container .row-label').first().click();
  await expect(page.locator('#mapa-wrapper.dup-isolando')).toHaveCount(0);
  // "x" dispensa nos dois
  await page.locator('#mapa-container .dup-badge .dup-x').first().click();
  await expect(page.locator('#mapa-container .dup-badge')).toHaveCount(0);
  // dispensa NÃO é permanente: reimportar reproduz o par → alerta volta
  await page.evaluate(async (txt) => { await window.importarPDF(window.parsear(txt)); }, mkDupPDF());
  await expect(page.locator('#mapa-container .dup-badge')).toHaveCount(2);
});

/* ════════════════════════ v1.5.6.1 — amarelo claro e translúcido ════════════════════════ */
// Compara PROPRIEDADES COMPUTADAS (navegador real) entre um bloco "Aguardando" e um
// "Confirmado"/"Hospedado": tudo tem de bater menos a MATIZ. A v1.5.5 pintava o amarelo com
// a cor sólida da bolinha (alpha 1) e ele lia como laranja/tijolo.
const _rgba = s => { const m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null; };
const _hue = ({ r, g, b }) => { const [R, G, B] = [r / 255, g / 255, b / 255]; const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn; if (!d) return 0; const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; return (h * 60 + 360) % 360; };
const _lum = ({ r, g, b }) => { const c = [r, g, b].map(x => { const v = x / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const _contraste = (f, bg) => { const [x, y] = [_lum(f), _lum(bg)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
// composição alpha do fundo do bloco sobre o fundo da célula (o que o olho realmente vê)
const _sobre = (fg, s) => ({ r: fg.r * fg.a + s.r * (1 - fg.a), g: fg.g * fg.a + s.g * (1 - fg.a), b: fg.b * fg.a + s.b * (1 - fg.a), a: 1 });

async function receitas(page) {
  return page.evaluate(() => {
    const g = sel => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      const nome = el.querySelector('.cell-nome,.cell-nome-duplo');
      const info = el.querySelector('.cell-info');
      return {
        bg: cs.backgroundColor, borda: cs.borderTopColor,
        bordaW: cs.borderTopWidth, bordaS: cs.borderTopStyle, raio: cs.borderTopLeftRadius,
        nome: nome ? getComputedStyle(nome).color : null,
        info: info ? getComputedStyle(info).color : null,
      };
    };
    const cel = document.querySelector('#mapa-container .cell');
    return {
      // :not(.cortado-esq) — o recorte de continuação (check-in no passado) zera cantos/borda
      // esquerda por conta própria; não tem relação com a receita de COR (comparar maçã com maçã).
      am: g('#mapa-container .cell-span.amarelo:not(.cortado-esq)'),
      az: g('#mapa-container .cell-span.azul:not(.cortado-esq)'),
      celula: cel ? getComputedStyle(cel).backgroundColor : null,
    };
  });
}

test('v1.5.6.1 (7.1) bloco Aguardando = vidro amarelo: mesma receita computada do azul, só a matiz muda', async ({ page }) => {
  await boot(page);
  await importar(page);
  const r = await receitas(page);
  expect(r.am).not.toBeNull();
  expect(r.az).not.toBeNull();

  const bgAm = _rgba(r.am.bg), bgAz = _rgba(r.az.bg);
  // 1) NÃO é sólido: fundo translúcido, com o MESMO alpha do azul
  expect(bgAm.a).toBeLessThan(1);
  expect(bgAm.a).toBeCloseTo(bgAz.a, 3);
  // 2) borda: mesma espessura/estilo/raio do azul, cor sólida
  expect(r.am.bordaW).toBe(r.az.bordaW);
  expect(r.am.bordaS).toBe('solid');
  expect(r.am.bordaS).toBe(r.az.bordaS);
  expect(r.am.raio).toBe(r.az.raio);
  expect(_rgba(r.am.borda).a).toBe(1);
  // 3) só a MATIZ difere — e é amarela, não laranja (--laranja #f97316 fica em ~25°)
  const h = _hue(bgAm);
  expect(Math.abs(h - _hue(bgAz))).toBeGreaterThan(10);
  expect(h).toBeGreaterThanOrEqual(38);
  expect(h).toBeLessThanOrEqual(70);
  // borda na mesma matiz do fundo (a cor da bolinha "Aguardando")
  expect(Math.abs(_hue(_rgba(r.am.borda)) - h)).toBeLessThan(2);
  // 4) .cell-info sem tratamento próprio: igual ao do azul (herda --muted)
  if (r.am.info && r.az.info) expect(r.am.info).toBe(r.az.info);
});

test('v1.5.6.1 (7.2) texto do bloco amarelo é legível (contraste >= 4.5:1) nos dois temas', async ({ page }) => {
  await boot(page);
  await importar(page);
  for (const tema of ['escuro', 'claro']) {
    if (tema === 'claro') { await page.evaluate(() => window.toggleTheme()); await page.waitForTimeout(150); }
    const r = await receitas(page);
    const visto = _sobre(_rgba(r.am.bg), _rgba(r.celula)); // fundo real percebido do bloco
    const c = _contraste(_rgba(r.am.nome), visto);
    expect(c, `contraste do nome no tema ${tema}: ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  }
});

test('v1.5.6.1 (7.2) azul/hospedado/moto intactos: translúcidos, borda sólida, nenhum laranja', async ({ page }) => {
  await boot(page);
  await importar(page);
  await importarComandas(page);
  const cores = await page.evaluate(() => {
    const out = {};
    ['azul', 'hospedado', 'amarelo', 'moto-c'].forEach(c => {
      const el = document.querySelector('#mapa-container .cell-span.' + c);
      if (el) { const cs = getComputedStyle(el); out[c] = { bg: cs.backgroundColor, borda: cs.borderTopColor }; }
    });
    return out;
  });
  expect(Object.keys(cores).length).toBeGreaterThanOrEqual(3);
  Object.entries(cores).forEach(([c, v]) => {
    expect(_rgba(v.bg).a, `${c} translúcido`).toBeLessThan(1);
    expect(_rgba(v.borda).a, `${c} com borda sólida`).toBe(1);
    const h = _hue(_rgba(v.bg));
    expect(h < 20 || h > 35, `${c} não é laranja (hue ${h.toFixed(1)})`).toBeTruthy();
  });
});

test('v1.5.6.1 (7.4) no destaque da busca o amarelo se comporta igual ao azul', async ({ page }) => {
  await boot(page);
  await importar(page);
  await page.evaluate(() => window.onBuscaInput('ANA')); // casa só com a reserva azul
  await page.waitForSelector('#mapa-wrapper.busca-ativa');
  const fora = await page.evaluate(() => {
    const g = sel => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return { op: cs.opacity, f: cs.filter, bg: cs.backgroundColor }; };
    return { am: g('.cell-span.amarelo:not(.busca-hit)'), az: g('.cell-span.azul:not(.busca-hit)') };
  });
  expect(fora.am).not.toBeNull();
  expect(fora.az).not.toBeNull();
  expect(fora.am.op).toBe(fora.az.op);   // mesmo escurecimento
  expect(fora.am.f).toBe(fora.az.f);     // mesmo filtro
  expect(_rgba(fora.am.bg).a).toBeLessThan(1); // continua vidro, não vira bloco opaco
});

test('v1.5.6.1 (7.5) blocos pequenos e "Carro 01/02" aguardando recebem a mesma receita', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(3);
    // MESMA reserva em 2 aptos, os DOIS aguardando → "Carro 01"/"Carro 02", ambos amarelos
    const b = (apto, nome) => `${fb(ent)} ${fs(sai)} 1 2 ${apto} ABC 60001 H\nWHATSAPP\nObs do Apto: VERIFICAR INTERESSE\nHóspedes :\n${nome}\n${nome}\nDesbravador Software`;
    await window.importarPDF(window.parsear([b('301', 'DOIS CARROS'), b('302', 'DOIS CARROS')].join('\n')));
  });
  await page.waitForSelector('.cell-span.amarelo');
  await expect(page.locator('.cell-span.amarelo', { hasText: 'Carro 01' })).toHaveCount(1);
  await expect(page.locator('.cell-span.amarelo', { hasText: 'Carro 02' })).toHaveCount(1);
  const todos = await page.evaluate(() => [...document.querySelectorAll('#mapa-container .cell-span.amarelo')].map(el => {
    const cs = getComputedStyle(el);
    return cs.backgroundColor + '|' + cs.borderTopColor + '|' + cs.borderTopWidth;
  }));
  expect(todos.length).toBeGreaterThanOrEqual(2);
  expect(new Set(todos).size, 'todas as variações do bloco amarelo com a MESMA receita').toBe(1);
  todos.forEach(t => expect(_rgba(t.split('|')[0]).a).toBeLessThan(1));
});

/* ════════════════════════ v1.5.7 ════════════════════════ */
// snapshot POR CARRO (data-chave) — `data-nro` repete entre os carros da mesma reserva.
const snapCarros = (page) => page.evaluate(() => {
  const m = {};
  document.querySelectorAll('#mapa-container .cell-span[data-chave]').forEach(s => {
    const wr = s.closest('[data-vaga]'); if (wr) m[s.dataset.chave] = wr.dataset.vaga;
  });
  return m;
});
const OBS_TOTAL4 = 'GARAGEM TOTAL 04 CARROS (03 PEQUENOS E 01 GRANDE)';
async function importarMultiApto(page, nro, obs) {
  await page.evaluate(async ({ nro, obs }) => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const ent = d(0), sai = d(4);
    const b = apto => `${fb(ent)} ${fs(sai)} 1 2 ${apto} ABC ${nro} H\nBOOKING 413101ID20542561\nObs do Apto: ${obs}\nHóspedes :\nFAMILIA HENRICHSEN\nFAMILIA HENRICHSEN\nDesbravador Software`;
    await window.importarPDF(window.parsear(['352', '354', '355', '387', '390'].map(b).join('\n')));
  }, { nro, obs });
  await page.waitForSelector('.cell-span');
}

test('v1.5.7 (7.1) CENTRAL: reserva multi-apto com TOTAL 04 mostra 4 carros no mapa — não 20', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1400 });
  await boot(page);
  await importarMultiApto(page, '26389', OBS_TOTAL4);
  await expect(page.locator('.cell-span', { hasText: 'FAMILIA HENRICHSEN' })).toHaveCount(4);
  await expect(page.locator('.cell-span .cell-carro', { hasText: 'Carro 04' })).toHaveCount(1);
  await expect(page.locator('.cell-span .cell-carro', { hasText: 'Carro 05' })).toHaveCount(0);
  // 4 aptos com carro (1 fica sem — decidido no check-in, não pelo app)
  const aptos = await page.evaluate(() => [...document.querySelectorAll('.cell-span')]
    .filter(s => /FAMILIA HENRICHSEN/.test(s.textContent))
    .map(s => (s.textContent.match(/Ap (\d+)/) || [])[1]));
  expect(new Set(aptos).size).toBe(4);
  expect(aptos).not.toContain('390');
  // multi-apto NÃO é duplicata (regra da v1.5.6 preservada)
  await expect(page.locator('#mapa-container .dup-badge')).toHaveCount(0);
});

test('v1.5.7 (7.2) CENTRAL: arrastar UM carro da reserva multi-carro move só ele', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1400 });
  await boot(page);
  await importarMultiApto(page, '26389', OBS_TOTAL4);
  const antes = await snapCarros(page);
  const usadas = new Set(Object.values(antes));
  let livre = null; for (let k = 1; k <= 18; k++) { if (!usadas.has('P' + k)) { livre = 'P' + k; break; } }
  expect(livre).toBeTruthy();
  const alvoChave = Object.keys(antes).find(k => k.includes('__354__'));
  expect(alvoChave).toBeTruthy();
  const src = page.locator(`.cell-span[data-chave="${alvoChave}"]`);
  await src.scrollIntoViewIfNeeded();
  const sb = await src.boundingBox();
  const tb = await page.locator(`.row-cells[data-vaga="${livre}"]`).boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(tb.x + 60, tb.y + tb.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('#mover-modal')).toBeVisible();
  await page.click('#mover-confirmar');
  await expect(page.locator(`.row-cells[data-vaga="${livre}"] .cell-span[data-chave="${alvoChave}"]`)).toHaveCount(1);
  const depois = await snapCarros(page);
  expect(depois[alvoChave]).toBe(livre);
  for (const k of Object.keys(antes)) {
    if (k !== alvoChave) expect(depois[k], `carro ${k} não pode se mover junto`).toBe(antes[k]);
  }
  // um único ✋ e um único registro de ajuste, gravado pela chave do CARRO
  await expect(page.locator('.cell-span.tem-ajuste')).toHaveCount(1);
  const ajustes = await page.evaluate(() => window.dbGetAll('ajustes'));
  expect(ajustes.length).toBe(1);
  expect(ajustes[0].nro).toBe(alvoChave);
});

test('v1.5.7 (7.3) dar baixa em carros recomputa "Carro X de N" na hora', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1400 });
  await boot(page);
  await importarMultiApto(page, '26390', 'GARAGEM TOTAL 05 CARROS');
  const rotulos = () => page.evaluate(() => [...document.querySelectorAll('#mapa-container .cell-carro')].map(e => e.textContent).sort());
  expect(await rotulos()).toEqual(['Carro 01', 'Carro 02', 'Carro 03', 'Carro 04', 'Carro 05']);
  await page.evaluate(async () => {
    const cs = window.conjuntoAtivo().filter(r => String(r.nro) === '26390');
    await window.salvarStatusManual(window.chaveCarro(cs[1]), 'sem_garagem');
    await window.salvarStatusManual(window.chaveCarro(cs[3]), 'sem_garagem');
  });
  await expect(page.locator('.cell-span', { hasText: 'FAMILIA HENRICHSEN' })).toHaveCount(3);
  expect(await rotulos()).toEqual(['Carro 01', 'Carro 02', 'Carro 03']);
});

test('v1.5.7 (7.4) botão Limpar: confirma → mapa zera e a Gestão permanece', async ({ page }) => {
  await boot(page);
  await importar(page);
  await expect(page.locator('#mapa-container .cell-span').first()).toBeVisible();
  await page.click('#tab-gestao');
  await page.evaluate(() => window.gestaoAddFuncionario('Douglas'));
  // v1.5.9 (F) — modelo editado pelo usuário + telefone + envio: tudo isso tem de sobreviver ao Limpar
  await page.evaluate(() => window.gestaoSetModelo('verificando', 1, 'MODELO DO DOUG [nome] [ota]'));
  await page.evaluate(async () => { await window.dbPut('contatos', { nro: '30003', telefone: '5547999990000', telefoneStatus: 'resolvido', atualizadoEm: Date.now() }); await window.registrarEnvio('30003', 'verificando', 0, 'copiado'); });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => localStorage.getItem('garagem_layout'))).not.toBeNull();
  const gestaoAntes = await page.evaluate(async () => JSON.stringify(await window.dbGetAll('gestao')));
  // SEM confirmar, nada é apagado
  await page.click('text=🧹 Limpar informações');
  await expect(page.locator('#limpar-modal')).toBeVisible();
  await expect(page.locator('#limpar-modal')).toContainText('IRREVERSÍVEL');
  await expect(page.locator('#limpar-detalhe')).toContainText('Posições das reservas no mapa');
  await expect(page.locator('#limpar-preserva')).toContainText('modelos de mensagem');
  await expect(page.locator('#limpar-preserva')).toContainText('Telefones cadastrados');
  await expect(page.locator('#limpar-preserva')).toContainText('Histórico de envios');
  await page.click('#limpar-modal >> text=Cancelar');
  await expect(page.locator('#limpar-modal')).toBeHidden();
  expect(await page.evaluate(async () => (await window.dbGetAll('reservas')).length)).toBeGreaterThan(0);
  // agora confirmando
  await page.click('text=🧹 Limpar informações');
  await page.click('#limpar-confirmar');
  await expect(page.locator('#limpar-modal')).toBeHidden();
  await page.waitForTimeout(400);
  const vazios = await page.evaluate(async () => {
    const out = {};
    for (const s of ['reservas', 'hospedados', 'ajustes', 'reservasManuais']) out[s] = (await window.dbGetAll(s)).length;
    return out;
  });
  Object.entries(vazios).forEach(([s, n]) => expect(n, `store ${s}`).toBe(0));
  expect(await page.evaluate(async () => JSON.stringify(await window.dbGetAll('gestao')))).toBe(gestaoAntes);
  // posições apagadas (o redesenho do mapa vazio pode regravar um layout vazio `{}` — sem nenhuma posição)
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('garagem_layout') || '{}')).length)).toBe(0);
  expect(await page.evaluate(async () => (await window.dbGetAll('contatos')).some(c => c.nro === '30003'))).toBe(true);
  expect(await page.evaluate(async () => (await window.dbGetAll('envios')).some(e => e.nro === '30003' && e.tipo === 'copiado'))).toBe(true);
  // modelos continuam na Gestão (visíveis e usáveis)
  await expect(page.locator('#tab-gestao')).toBeVisible();
  expect(await page.evaluate(() => window.getGestaoConfig().modelos.verificando[1])).toBe('MODELO DO DOUG [nome] [ota]');
  await page.click('#tab-mapa');
  await expect(page.locator('#mapa-container .cell-span')).toHaveCount(0);
  // e volta a funcionar
  await importar(page);
  await expect(page.locator('#mapa-container .cell-span').first()).toBeVisible();
});

test('v1.5.7 (7.6) fim de semana e feriado realçados pela DATA; aguardando segue legível por cima', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1200 });
  await boot(page);
  // uma reserva "Aguardando" em setembro (o mapa só desenha a régua de datas quando há reservas)
  await page.evaluate(async () => {
    const ano = String(new Date().getFullYear()).slice(2);
    await window.importarPDF(window.parsear(
      `01/09/${ano} 10/09 1 2 301 ABC 71001 H\nWHATSAPP\nObs do Apto: VERIFICAR INTERESSE\nHóspedes :\nAMARELO SOBRE FDS\nAMARELO SOBRE FDS\nDesbravador Software`));
  });
  // janela de setembro: contém o dia 7 (feriado calculado) e vários fins de semana
  await page.evaluate(() => {
    const ano = new Date().getFullYear();
    window.setRange(new Date(ano, 8, 1), new Date(ano, 8, 14));
  });
  await page.waitForSelector('#mapa-container .dates-row');
  await page.waitForTimeout(150);
  const conf = await page.evaluate(() => {
    const ano = new Date().getFullYear();
    const heads = [...document.querySelectorAll('#mapa-container .dates-row')[0].querySelectorAll('.date-cell')];
    return heads.map((h, i) => {
      const dt = new Date(ano, 8, 1 + i);
      const cls = h.classList.contains('feriado') ? 'feriado' : (h.classList.contains('fds') ? 'fds' : '');
      return { dia: 1 + i, dow: dt.getDay(), cls, esperado: window.realceDoDia(dt), titulo: h.title || '' };
    });
  });
  conf.forEach(c => expect(c.cls, `dia ${c.dia}/09`).toBe(c.esperado));
  const sete = conf.find(c => c.dia === 7);
  expect(sete.cls, '07/09 é feriado calculado pelo app').toBe('feriado');
  expect(sete.titulo).toBe('Independência');
  expect(conf.filter(c => c.dow === 0 || c.dow === 6).every(c => c.cls === 'fds' || c.cls === 'feriado')).toBeTruthy();
  expect(conf.some(c => c.cls === '')).toBeTruthy(); // dias úteis comuns ficam sem realce

  // bloco "Aguardando" por cima de coluna realçada: cor do bloco INALTERADA e borda sólida por cima
  await page.waitForSelector('.cell-span.amarelo');
  const vis = await page.evaluate(() => {
    const bl = document.querySelector('#mapa-container .cell-span.amarelo');
    const cel = document.querySelector('#mapa-container .cell.fds');
    const cs = getComputedStyle(bl);
    return { bg: cs.backgroundColor, blocoBg: cs.backgroundImage, borda: cs.borderTopColor,
      bordaW: cs.borderTopWidth, bordaS: cs.borderTopStyle,
      celBg: cel ? getComputedStyle(cel).backgroundImage : null };
  });
  const a = (vis.bg.match(/rgba?\([\d.]+,\s*[\d.]+,\s*[\d.]+,\s*([\d.]+)\)/) || [])[1];
  expect(parseFloat(a), 'amarelo NÃO foi mexido nesta versão').toBeCloseTo(0.18, 2);
  expect(vis.borda).toMatch(/rgb\(/);                       // borda sólida do bloco, por cima do realce
  expect(vis.bordaS).toBe('solid');
  expect(parseFloat(vis.bordaW)).toBeGreaterThan(0);
  expect(vis.celBg).toContain('gradient');                  // o realce vive na célula, atrás do bloco
  expect(vis.blocoBg).not.toContain('gradient');            // e NÃO entra no bloco
});

/* ════════════════════════ v1.5.8 — motor do mapa ════════════════════════ */
// blocos do relatório de reservas com datas relativas a hoje: {nro, apto, obs, nome, e, s, origem?}
async function importarBlocos(page, blocos) {
  await page.evaluate(async (bs) => {
    const pad = n => String(n).padStart(2, '0');
    const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
    const fb = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${String(x.getFullYear()).slice(2)}`;
    const fs = x => `${pad(x.getDate())}/${pad(x.getMonth() + 1)}`;
    const txt = bs.map(b => `${fb(d(b.e))} ${fs(d(b.s))} 1 2 ${b.apto} ABC ${b.nro} H\n${b.origem || 'WHATSAPP'}\nObs do Apto: ${b.obs}\nHóspedes :\n${b.nome}\n${b.nome}\nDesbravador Software`).join('\n');
    await window.importarPDF(window.parsear(txt));
  }, blocos);
  await page.waitForSelector('#mapa-container .cell-span');
}
const layoutCompleto = (page) => page.evaluate(() => window.congelarLayout(window.getUltimaAlocacao()));
const sobreposicoes = (page) => page.evaluate(() => window.verificarSobreposicoes(window.getUltimaAlocacao()).length);
const chaveDe = (page, nro) => page.evaluate((n) => window.chaveCarro(window.conjuntoCompleto().find(r => String(r.nro) === n)), nro);
const TRES = [
  { nro: '81001', apto: '201', obs: 'GARAGEM PEQUENO', nome: 'ANA TROCA', e: 0, s: 5 },
  { nro: '81002', apto: '202', obs: 'GARAGEM PEQUENO', nome: 'BIA TROCA', e: 1, s: 6 },
  { nro: '81003', apto: '203', obs: 'GARAGEM PEQUENO', nome: 'CAIO PARADO', e: 0, s: 4 },
];

test('v1.5.8 (A) soltar sobre ocupado → TROCA de lugar; ninguém mais se move; aviso + log', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, TRES);
  const antes = await snapCarros(page);
  const kA = await chaveDe(page, '81001'), kB = await chaveDe(page, '81002'), kC = await chaveDe(page, '81003');
  await arrastar(page, 'ANA TROCA', antes[kB]);
  await expect(page.locator('#mover-conflito')).toContainText('BIA TROCA');
  await expect(page.locator('#mover-conflito')).toContainText('troca de lugar');
  await page.click('#mover-confirmar');
  await expect(page.locator('#copy-toast')).toContainText('BIA TROCA foi para a vaga');
  const depois = await snapCarros(page);
  expect(depois[kA]).toBe(antes[kB]);
  expect(depois[kB]).toBe(antes[kA]);
  expect(depois[kC]).toBe(antes[kC]);
  expect(await sobreposicoes(page)).toBe(0);
  const aj = await page.evaluate(async (k) => (await window.dbGetAll('ajustes')).find(a => a.nro === k), kB);
  expect(aj.historico.some(h => h.tipo === 'deslocado')).toBeTruthy();
  await page.click('text=✍️ Edições');
  await expect(page.locator('#edicoes-corpo')).toContainText('BIA TROCA foi para a vaga');
});

test('v1.5.8 (A) garagem lotada: soltar o do overbooking sobre ocupado → o deslocado vai p/ o OVERBOOKING com aviso', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 2600 });
  await boot(page);
  const bs = []; for (let i = 0; i < 33; i++) bs.push({ nro: String(82000 + i), apto: String(300 + i), obs: 'GARAGEM PEQUENO', nome: 'LOTADO ' + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + Math.floor(i / 26)), e: 0, s: 5 });
  await importarBlocos(page, bs);
  const over = page.locator('.row-cells[data-vaga="OVERBOOKING"] .cell-span');
  await expect(over).toHaveCount(1);
  const nomeOver = (await over.locator('.cell-nome').innerText()).trim();
  const ocupanteP3 = (await page.locator('.row-cells[data-vaga="P3"] .cell-span .cell-nome').innerText()).trim();
  const statusAntes = await page.evaluate((n) => window.conjuntoCompleto().find(r => r.nomeCompleto === n)._statusEfetivo, ocupanteP3);
  await arrastar(page, nomeOver, 'P3');
  await expect(page.locator('#mover-conflito')).toContainText('não há vaga livre');
  await page.click('#mover-confirmar');
  await expect(page.locator('#copy-toast')).toContainText(`${ocupanteP3} foi para o overbooking`);
  await expect(page.locator('.row-cells[data-vaga="P3"] .cell-span', { hasText: nomeOver })).toHaveCount(1);
  await expect(page.locator('.row-cells[data-vaga="OVERBOOKING"] .cell-span', { hasText: ocupanteP3 })).toHaveCount(1);
  expect(await page.evaluate((n) => window.conjuntoCompleto().find(r => r.nomeCompleto === n)._statusEfetivo, ocupanteP3)).toBe(statusAntes);
  expect(await sobreposicoes(page)).toBe(0);
});

test('v1.5.8 (B) encaixe manual + trocar Hoje/Semana/Mês/Ano/período → NADA se move', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, TRES.concat([{ nro: '81004', apto: '204', obs: 'VERIFICAR', nome: 'DUDA FUTURA', e: 12, s: 15 }]));
  await arrastar(page, 'CAIO PARADO', 'P9');
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P9"] .cell-span', { hasText: 'CAIO PARADO' })).toHaveCount(1);
  const ref = await layoutCompleto(page);
  const domRef = await snapCarros(page);
  for (const f of ['verHoje', 'verSemana', 'resetarFiltro', 'verAnoTodo']) {
    await page.evaluate((fn) => window[fn](), f);
    expect(await layoutCompleto(page), f).toEqual(ref);
  }
  await page.evaluate(() => { const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() + 10); const b = new Date(a); b.setDate(b.getDate() + 6); window.setRange(a, b); });
  expect(await layoutCompleto(page), 'período customizado').toEqual(ref);
  await page.evaluate(() => window.resetarFiltro());
  expect(await snapCarros(page)).toEqual(domRef);
});

test('v1.5.8 (B) reimportar o MESMO relatório → idêntico; +1 nova → só ela é encaixada; reabrir → idêntico', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, TRES);
  await arrastar(page, 'BIA TROCA', 'P12');
  await page.click('#mover-confirmar');
  await expect(page.locator('.row-cells[data-vaga="P12"] .cell-span', { hasText: 'BIA TROCA' })).toHaveCount(1);
  const ref = await layoutCompleto(page);
  await importarBlocos(page, TRES);
  expect(await layoutCompleto(page)).toEqual(ref);
  await importarBlocos(page, TRES.concat([{ nro: '81009', apto: '209', obs: 'GARAGEM PEQUENO', nome: 'NOVA CHEGADA', e: 0, s: 3 }]));
  const depois = await layoutCompleto(page);
  for (const k of Object.keys(ref)) expect(depois[k], k).toBe(ref[k]);
  expect(Object.keys(depois).length).toBe(Object.keys(ref).length + 1);
  await page.reload();
  await page.evaluate(() => window.__appReady);
  await page.waitForSelector('#mapa-container .cell-span');
  expect(await layoutCompleto(page)).toEqual(depois);
});

test('v1.5.8 (C) conflito PMS × manual: igual não avisa; diferente avisa; "Manter" e "Usar o PMS" resolvem e vão p/ o log', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  const base = [{ nro: '83001', apto: '301', obs: 'VERIFICAR INTERESSE', nome: 'CONFLITO UM', e: 0, s: 5 },
                { nro: '83002', apto: '302', obs: 'VERIFICAR INTERESSE', nome: 'CONFLITO DOIS', e: 0, s: 5 }];
  await importarBlocos(page, base);
  for (const n of ['CONFLITO UM', 'CONFLITO DOIS']) {
    await page.locator('.cell-span', { hasText: n }).first().click();
    await page.locator('#detalhe-corpo .status-sel').selectOption('confirmado');
    await page.click('#detalhe-acoes >> text=Fechar');
  }
  await importarBlocos(page, base); // PMS igual
  await expect(page.locator('#pend-n')).toHaveText('0');
  // PMS muda: UM ganha 1 diária; DOIS passa a ter garagem GRANDE confirmada
  await importarBlocos(page, [{ ...base[0], s: 6 }, { ...base[1], obs: 'GARAGEM GRANDE' }]);
  await expect(page.locator('#pend-n')).toHaveText('2');
  await expect(page.locator('#pend-btn')).toHaveClass(/tem/);
  await expect(page.locator('.cell-span', { hasText: 'CONFLITO UM' }).locator('.pend-badge.pend-conflito')).toHaveCount(1);
  await page.click('#pend-btn');
  await expect(page.locator('#pendencias-corpo')).toContainText('Conflito PMS × edição manual — 2');
  await page.locator('#pendencias-corpo .pend-item', { hasText: 'CONFLITO UM' }).click();
  await expect(page.locator('#pend-modal')).toBeVisible();
  await expect(page.locator('#pend-corpo .pend-tab')).toContainText('Sua edição');
  await expect(page.locator('#pend-corpo .pend-tab')).toContainText('PMS agora');
  await expect(page.locator('#pend-corpo tr.pend-dif')).toHaveCount(1);
  await page.click('#pend-acoes >> text=Manter minha edição');
  await expect(page.locator('#pend-n')).toHaveText('1');
  await importarBlocos(page, [{ ...base[0], s: 6 }, { ...base[1], obs: 'GARAGEM GRANDE' }]); // mesmo PMS → "Manter" não volta
  await expect(page.locator('#pend-n')).toHaveText('1');
  await page.locator('.cell-span', { hasText: 'CONFLITO DOIS' }).locator('.pend-badge.pend-conflito').click();
  await page.click('#pend-acoes >> text=Usar o PMS');
  await expect(page.locator('#pend-n')).toHaveText('0');
  const k2 = await chaveDe(page, '83002');
  const aj2 = await page.evaluate(async (k) => (await window.dbGetAll('ajustes')).find(a => a.nro === k), k2);
  expect(aj2.statusManual).toBeNull(); // passou a valer o PMS (garagem grande confirmada)
  await page.click('text=✍️ Edições');
  await expect(page.locator('#edicoes-corpo')).toContainText('manteve a edição manual');
  await expect(page.locator('#edicoes-corpo')).toContainText('passou a valer o PMS');
});

test('v1.5.8 (C/H) "sem garagem" em conflito (fora do mapa) aparece no contador, na lista e nas editadas', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  const b = { nro: '84001', apto: '401', obs: 'GARAGEM PEQUENO', nome: 'FORA DO MAPA', e: 0, s: 5 };
  const fica = { nro: '84002', apto: '402', obs: 'GARAGEM PEQUENO', nome: 'FICA', e: 0, s: 5 };
  await importarBlocos(page, [b, fica]);
  await page.locator('.cell-span', { hasText: 'FORA DO MAPA' }).first().click();
  await page.locator('#detalhe-corpo .status-sel').selectOption('sem_garagem');
  await page.click('#detalhe-acoes >> text=Fechar');
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'FORA DO MAPA' })).toHaveCount(0);
  await importarBlocos(page, [{ ...b, s: 7 }, fica]);
  await expect(page.locator('#pend-n')).toHaveText('1');
  await page.click('#pend-btn');
  await expect(page.locator('#pendencias-corpo .pend-item', { hasText: 'FORA DO MAPA' })).toContainText('fora do mapa');
  await page.click('#pendencias-modal .modal-x');
  await page.check('#chk-semgar');
  await expect(page.locator('.secao-semgar .semgar-item', { hasText: 'FORA DO MAPA' }).locator('.pend-badge')).toContainText('conflito PMS');
});

test('v1.5.8 (D) reverter "sem garagem" pela lista de editadas → volta encaixada, sem mover quem já estava', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, [
    { nro: '85001', apto: '501', obs: 'GARAGEM PEQUENO', nome: 'MULTI CARRO', e: 0, s: 5 },
    { nro: '85001', apto: '502', obs: 'VERIFICAR', nome: 'MULTI CARRO', e: 0, s: 5 },
    { nro: '85002', apto: '503', obs: 'GARAGEM PEQUENO', nome: 'VIZINHO', e: 0, s: 5 }]);
  const carros = await page.evaluate(() => window.conjuntoCompleto().filter(r => r.nro === '85001').map(r => window.chaveCarro(r)));
  await page.evaluate(async (k) => window.onStatusChange(k, 'sem_garagem'), carros[0]);
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'MULTI CARRO' })).toHaveCount(1);
  const antes = await snapCarros(page);
  await page.check('#chk-semgar');
  await page.locator('.secao-semgar .semgar-item', { hasText: 'MULTI CARRO' }).locator('.status-sel').selectOption('confirmado');
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'MULTI CARRO' })).toHaveCount(2);
  const depois = await snapCarros(page);
  for (const k of Object.keys(antes)) expect(depois[k], k + ' não se moveu').toBe(antes[k]);
  // só o carro que estava sem garagem mudou de status; o outro (aguardando do PMS) não foi tocado
  const ajs = await page.evaluate(async () => Object.fromEntries((await window.dbGetAll('ajustes')).map(a => [a.nro, a.statusManual])));
  expect(ajs[carros[0]]).toBe('confirmado');
  expect(ajs[carros[1]] == null).toBeTruthy();
  expect(await sobreposicoes(page)).toBe(0);
});

test('v1.5.8 (E) Confirmada ganha "Vaga extra"; mover não muda o status; volta p/ vaga normal livre', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, [{ nro: '86001', apto: '601', obs: 'GARAGEM PEQUENO', nome: 'CONFIRMADA EXTRA', e: 0, s: 5 }]);
  await page.locator('.cell-span', { hasText: 'CONFIRMADA EXTRA' }).first().click();
  await expect(page.locator('#detalhe-corpo .status-sel option[value="__extra__"]')).toHaveCount(1);
  await page.locator('#detalhe-corpo .status-sel').selectOption('__extra__');
  await expect(page.locator('.row-cells[data-vaga="EXTRA1"] .cell-span', { hasText: 'CONFIRMADA EXTRA' })).toHaveCount(1);
  expect(await page.evaluate(() => window.conjuntoCompleto().find(r => r.nro === '86001')._statusEfetivo)).toBe('confirmado');
  const k = await chaveDe(page, '86001');
  expect(await page.evaluate(async (kk) => (await window.dbGetAll('ajustes')).find(a => a.nro === kk).statusManual, k)).toBeNull();
  if (await page.locator('#detalhe-modal').isVisible()) await page.click('#detalhe-acoes >> text=Fechar');
  await page.locator('.row-cells[data-vaga="EXTRA1"] .cell-span').first().click();
  await page.locator('#detalhe-corpo .status-sel').selectOption('__normal__');
  await expect(page.locator('.row-cells[data-vaga="EXTRA1"] .cell-span')).toHaveCount(0);
  await expect(page.locator('.row-cells[data-vaga^="P"] .cell-span', { hasText: 'CONFIRMADA EXTRA' })).toHaveCount(1);
});

test('v1.5.8 (F) 3 motos da mesma hospedagem + 1 de outra reserva → pareamento visível, Moto X de 3, grupo, destaque', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, [{ nro: '87001', apto: '701', obs: 'GARAGEM MOTO', nome: 'MOTO OUTRA RESERVA', e: 0, s: 4 }]);
  const txt = montarComandas([blocoComanda('702', 'TRES MOTOS', dias(0), dias(5), '', 'MOTO - BAIXA 2025')]).replace(' 1 ESTACIONAMENTO MOTO', ' 3 ESTACIONAMENTO MOTO');
  await page.evaluate(async (t) => { await window.importarComandas(window.parsearComandas(t)); }, txt);
  await page.waitForSelector('.cell-span.moto-c');
  expect(await page.evaluate(() => window.conjuntoCompleto().filter(r => r.ehHospedado && r.apto === '702').length)).toBe(3);
  const motos = page.locator('#mapa-container .cell-span.moto-c');
  await expect(motos).toHaveCount(2);                                  // 4 motos = 2 vagas
  await expect(page.locator('#mapa-container .cell-span.moto-compartilhada')).toHaveCount(1);
  await expect(page.locator('#mapa-container .cell-span.moto-compartilhada')).toContainText('compartilhada');
  await expect(page.locator('#mapa-container .cell-span.moto-compartilhada')).toContainText('#87001');
  for (const x of ['Moto 1 de 3', 'Moto 2 de 3', 'Moto 3 de 3']) await expect(page.locator('#mapa-container .moto-id', { hasText: x })).toHaveCount(1);
  await expect(page.locator('#mapa-container .moto-grupo')).toHaveCount(3); // a letra do grupo nas 3 motos
  await page.locator('#mapa-container [data-moto-idx]', { hasText: 'TRES MOTOS' }).first().click();
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await expect(page.locator('#detalhe-corpo')).toContainText('de 3');
  await page.click('#detalhe-acoes >> text=Fechar');
  await expect(page.locator('#mapa-container .cell-span.moto-c.destaque-clique')).toHaveCount(2); // as 3 motos (2 vagas)
  expect(await sobreposicoes(page)).toBe(0);
});

test('v1.5.8 (G) mais de 1 carro no apto → pendência ×2; "Confirmar exceção" some e vai p/ o log; "Corrigir" + sem garagem some sozinha', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  await importarBlocos(page, [
    { nro: '88001', apto: '801', obs: 'GARAGEM 02 CARROS', nome: 'DOIS CARROS A', e: 0, s: 5 },
    { nro: '88002', apto: '802', obs: 'GARAGEM 02 CARROS', nome: 'DOIS CARROS B', e: 0, s: 5 }]);
  await expect(page.locator('#pend-n')).toHaveText('2');
  await expect(page.locator('.cell-span', { hasText: 'DOIS CARROS A' }).locator('.pend-badge.pend-excesso')).toHaveCount(2);
  await page.locator('.cell-span', { hasText: 'DOIS CARROS A' }).first().locator('.pend-badge.pend-excesso').click();
  await expect(page.locator('#pend-corpo')).toContainText('2 carros');
  await page.click('#pend-acoes >> text=Confirmar exceção');
  await expect(page.locator('#pend-n')).toHaveText('1');
  await page.click('#pend-btn');
  await page.locator('#pendencias-corpo .pend-item', { hasText: 'DOIS CARROS B' }).click();
  await page.click('#pend-acoes >> text=Corrigir');
  await expect(page.locator('#detalhe-modal')).toBeVisible();
  await page.locator('#detalhe-corpo .status-sel').selectOption('sem_garagem');
  await page.click('#detalhe-acoes >> text=Fechar');
  await expect(page.locator('#pend-n')).toHaveText('0');
  await page.click('text=✍️ Edições');
  await expect(page.locator('#edicoes-corpo')).toContainText('Exceção confirmada: 2 carros no apto 801');
});

test('v1.5.8 (H) contador soma conflito + excesso + duplicata; lista agrupada; clicar destaca e abre a resolução', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1600 });
  await boot(page);
  const base = [
    { nro: '89001', apto: '901', obs: 'VERIFICAR', nome: 'PEND CONFLITO', e: 0, s: 5 },
    { nro: '89002', apto: '902', obs: 'GARAGEM 02 CARROS', nome: 'PEND EXCESSO', e: 0, s: 5 },
    { nro: '89004', apto: '904', obs: 'GARAGEM PEQUENO Origem (Booking): 7700000001 / x', nome: 'PEND DUP OTA', e: 0, s: 5, origem: 'BOOKING 413101ID29990001' },
    { nro: '89005', apto: '905', obs: 'GARAGEM PEQUENO Origem (Booking): 7700000001 / x', nome: 'PEND DUP OTA 2', e: 0, s: 5, origem: 'BOOKING 413101ID29990002' }];
  await importarBlocos(page, base);
  await page.locator('.cell-span', { hasText: 'PEND CONFLITO' }).first().click();
  await page.locator('#detalhe-corpo .status-sel').selectOption('confirmado');
  await page.click('#detalhe-acoes >> text=Fechar');
  await importarBlocos(page, [{ ...base[0], s: 6 }, ...base.slice(1)]);
  await expect(page.locator('#pend-n')).toHaveText('3');
  await page.click('#pend-btn');
  await expect(page.locator('#pendencias-corpo .pend-grupo')).toHaveCount(3);
  await expect(page.locator('#pendencias-corpo')).toContainText('Possível duplicata — 1');
  await page.locator('#pendencias-corpo .pend-item', { hasText: 'Mesma reserva' }).click();
  await expect(page.locator('#mapa-wrapper')).toHaveClass(/dup-isolando/);     // regra/visual da v1.5.6 intactos
  await expect(page.locator('.cell-span.dup-foco')).toHaveCount(2);
  await page.click('#pend-btn');
  await page.locator('#pendencias-corpo .pend-item', { hasText: 'PEND CONFLITO' }).click();
  await expect(page.locator('#pend-modal')).toBeVisible();
  await expect(page.locator('.cell-span.destaque-clique')).toContainText('PEND CONFLITO');
});

/* ════════════════════════ v1.5.9 ════════════════════════ */
const AGUARDA_OTA = [
  { nro: '95001', apto: '501', obs: 'VERIFICAR INTERESSE Origem (Booking): 6093516736 / x', nome: 'ANA COPIA', e: 0, s: 5, origem: 'BOOKING 413101ID20542561' },
  { nro: '95002', apto: '502', obs: 'VERIFICAR INTERESSE Origem (Expedia): 2444736832 / x', nome: 'BIA ENVIO', e: 1, s: 6, origem: 'EXPEDIA 413101ID20608862' },
  { nro: '95003', apto: '503', obs: 'VERIFICAR INTERESSE', nome: 'CAIO SEM OTA', e: 2, s: 7 }];
async function gestaoComFuncionario(page) {
  await page.evaluate(() => { window.gestaoSetEmpresa('Hotel Gumz'); window.gestaoAddFuncionario(); const f = window.getGestaoConfig().funcionarios[0].id; window.gestaoSetFuncNome(f, 'Doug'); });
}

test('v1.5.9 (D) Aguardando → "Copiar mensagem" = texto do Contato → ícone no bloco → Confirmado → ícone some', async ({ page }) => {
  await boot(page);
  await gestaoComFuncionario(page);
  await page.evaluate(() => window.gestaoSetModelo('verificando', 0, 'Olá [nome], reserva [ota] via [canal] ([data]). [empresa] — [funcionario]'));
  await importarBlocos(page, AGUARDA_OTA);
  const bloco = page.locator('#mapa-container .cell-span', { hasText: 'ANA COPIA' });
  await expect(bloco.locator('.contatado-ico')).toHaveCount(0);
  await bloco.click();
  await expect(page.locator('#btn-copiar-msg')).toBeVisible();
  await expect(page.locator('#detalhe-corpo .ultima-copia')).toContainText('Ainda não copiada');
  await expect(page.locator('#detalhe-corpo')).toContainText('6093516736'); // Nº OTA certo no Detalhe
  await expect(page.locator('#detalhe-corpo')).not.toContainText('413101ID20542561');
  await page.click('#btn-copiar-msg'); // 1 modelo preenchido → copia direto
  await expect(page.locator('#copy-toast')).toContainText('Mensagem copiada');
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiado).toContain('Olá Ana Copia, reserva 6093516736 via Booking.com');
  expect(copiado).toContain('Hotel Gumz — Doug');
  // registro "copiado" + "Última cópia" + seção Envios identificando o tipo
  await expect(page.locator('#detalhe-corpo .ultima-copia')).toContainText(/Última cópia: \d{2}\/\d{2} \d{2}:\d{2}/);
  await expect(page.locator('#detalhe-prancheta')).toContainText('Texto copiado');
  expect(await page.evaluate(async () => (await window.dbGetAll('envios')).filter(e => e.nro === '95001' && e.tipo === 'copiado').length)).toBe(1);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.fecharDetalhe());
  // ícone de contatado no bloco, com data/hora no tooltip
  await expect(bloco.locator('.contatado-ico')).toHaveCount(1);
  await expect(bloco.locator('.contatado-ico')).toHaveAttribute('title', /mensagem copiada/);
  // o Contato gera EXATAMENTE o mesmo texto e marca a reserva como já contatada
  await page.click('#tab-contato');
  const item = page.locator('.ct-item[data-nro="95001"]');
  await expect(item).toHaveClass(/enviado/);
  await expect(item).toContainText('OTA 6093516736');
  await page.fill('#fone-95001', '47998765432'); // o Contato só abre a mensagem com telefone (o Detalhe copia sem)
  await page.click('#btn-fone-95001');
  await item.locator('.wa-btn', { hasText: 'Mensagem' }).click();
  expect(await page.locator('#envio-preview').inputValue()).toBe(copiado);
  await page.evaluate(() => window.fecharEnvio());
  // muda p/ Confirmado (fora de overbooking) → o ícone some
  await page.click('#tab-mapa');
  await bloco.click();
  await page.locator('#detalhe-corpo .status-sel').selectOption('confirmado');
  await page.evaluate(() => window.fecharDetalhe());
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'ANA COPIA' }).locator('.contatado-ico')).toHaveCount(0);
  // Confirmado → sem modelo aplicável → sem botão
  await page.locator('#mapa-container .cell-span', { hasText: 'ANA COPIA' }).click();
  await expect(page.locator('#btn-copiar-msg')).toHaveCount(0);
});

test('v1.5.9 (D) envio pelo Contato também marca o bloco; Sem garagem tira a marca; vários modelos → seletor em modo copiar', async ({ page }) => {
  await boot(page);
  await gestaoComFuncionario(page);
  await importarBlocos(page, AGUARDA_OTA);
  await page.click('#tab-contato');
  await page.fill('#fone-95002', '47998765432');
  await page.click('#btn-fone-95002');
  await page.locator('.ct-item[data-nro="95002"] .wa-btn', { hasText: 'Mensagem' }).click();
  await page.click('#envio-enviar');
  await page.click('#tab-mapa');
  const bloco = page.locator('#mapa-container .cell-span', { hasText: 'BIA ENVIO' });
  await expect(bloco.locator('.contatado-ico')).toHaveAttribute('title', /mensagem enviada/);
  await bloco.click();
  await expect(page.locator('#detalhe-prancheta')).toContainText('Enviado');
  await page.locator('#detalhe-corpo .status-sel').selectOption('sem_garagem');
  await page.evaluate(() => window.fecharDetalhe());
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'BIA ENVIO' })).toHaveCount(0); // sai do mapa, sem marca
  // vários modelos na categoria → o botão abre o MESMO seletor do Contato, em modo "copiar"
  await page.evaluate(() => window.gestaoSetModelo('verificando', 1, 'Modelo dois [nome]'));
  await page.locator('#mapa-container .cell-span', { hasText: 'CAIO SEM OTA' }).click();
  await page.click('#btn-copiar-msg');
  await expect(page.locator('#envio-modal')).toBeVisible();
  await expect(page.locator('#envio-copiar')).toBeVisible();
  await expect(page.locator('#envio-enviar')).toBeHidden();
  // reserva sem nº OTA + modelo com [ota] → aviso antes de copiar e no toast
  await page.evaluate(() => window.gestaoSetModelo('verificando', 1, 'Reserva [ota] de [nome]'));
  await page.evaluate(() => window.fecharEnvio());
  await page.locator('#mapa-container .cell-span', { hasText: 'CAIO SEM OTA' }).click();
  await page.click('#btn-copiar-msg');
  await page.locator('#envio-modelos button', { hasText: '2' }).click();
  await expect(page.locator('#envio-aviso')).toBeVisible();
  await expect(page.locator('#envio-aviso')).toContainText('[ota]');
  await page.click('#envio-copiar');
  await expect(page.locator('#copy-toast')).toContainText('[ota] sem dado');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Reserva  de Caio Sem Ota');
  await expect(page.locator('#mapa-container .cell-span', { hasText: 'CAIO SEM OTA' }).locator('.contatado-ico')).toHaveCount(1);
});

test('v1.5.9 (E) busca no Contato: nome, nº, nº OTA, apto, data (dd/mm e dd/mm/aaaa) + período; sem resultado → mensagem', async ({ page }) => {
  await boot(page);
  await importarBlocos(page, AGUARDA_OTA);
  await page.click('#tab-contato');
  const itens = page.locator('#ct-lista .ct-item');
  await expect(itens).toHaveCount(3);
  const busca = async (v, n) => { await page.fill('#ct-busca', v); await expect(itens).toHaveCount(n); };
  await busca('bia', 1);
  await busca('95003', 1);
  await busca('6093516736', 1);
  await busca('502', 1);
  const ent = await page.evaluate(() => { const r = window.conjuntoCompleto().find(x => x.nro === '95002'); const d = new Date(r.entrada); const p = n => String(n).padStart(2, '0'); return { dm: `${p(d.getDate())}/${p(d.getMonth() + 1)}`, dma: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }; });
  await busca(ent.dm, 1);
  await expect(itens.first()).toHaveAttribute('data-nro', '95002');
  await busca(ent.dma, 1);
  await busca('ninguem assim', 0);
  await expect(page.locator('#ct-lista')).toContainText('Nenhuma reserva Aguardando encontrada');
  await busca('', 3);
  // combinada com o período: a 95003 (entra em +2) fora da janela [hoje, +1] → busca por ela não acha
  await page.evaluate(() => { const d = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; }; window.setRange(d(0), d(1)); });
  await page.click('#tab-mapa'); await page.click('#tab-contato');
  await busca('caio', 0);
  await expect(page.locator('#ct-lista')).toContainText('neste período');
  await busca('ana', 1);
});

/* ════════════════════════ v1.5.10 — reencaixe inteligente, 5 extras e "sem garagem" em grupo ════════════════════════ */
// Garagem LOTADA (32 vagas) no período: 28 confirmadas avulsas + a #61000 com 4 aptos; 4 confirmadas sobram.
function mkLotada() {
  const e = dias(1), s = dias(6), out = [];
  for (let i = 0; i < 28; i++) out.push(bloco(String(60000 + i), e, s, String(100 + i), 'WHATSAPP', 'GARAGEM PEQUENO', 'LOTA ' + String.fromCharCode(65 + i % 26) + 'X'));
  for (let i = 0; i < 4; i++) out.push(bloco('61000', e, s, String(301 + i), 'WHATSAPP', 'GARAGEM PEQUENO', 'GRUPO SOUZA'));
  for (let i = 0; i < 4; i++) out.push(bloco(String(62000 + i), dias(2), dias(5), String(401 + i), 'WHATSAPP', 'GARAGEM PEQUENO', 'ESPERA LIMA'));
  return out.join('\n');
}
const est = (page) => page.evaluate(() => {
  const a = window.getUltimaAlocacao(); const n = x => String(x.nro);
  return { over: a.overflow.map(n).sort(), extras: Object.values(a.extras).flat().map(n), sob: window.verificarSobreposicoes(a).length,
    vaga: Object.fromEntries([...a.linhasP.map((l, i) => ['P' + (i + 1), l]), ...a.linhasG.map((l, i) => ['G' + (i + 1), l])].flatMap(([v, l]) => l.map(x => [window.chaveCarro(x), v]))) };
});
async function lotar(page) {
  await page.setViewportSize({ width: 1360, height: 1500 });
  await boot(page);
  await page.evaluate(async (t) => { await window.importarPDF(window.parsear(t)); }, mkLotada());
  await page.waitForSelector('.cell-span');
}
async function abrirGrupoSouza(page) {
  await page.evaluate(() => window.abrirDetalheReserva(window.conjuntoCompleto().find(r => String(r.nro) === '61000')));
}
test('v1.5.10 sem garagem PARA TODOS: 1 confirmação, os 4 do overbooking sobem sozinhos; Ver e Desfazer', async ({ page }) => {
  await lotar(page);
  const a0 = await est(page); expect(a0.over).toHaveLength(4); expect(a0.over).not.toContain('61000');
  await abrirGrupoSouza(page);
  await page.getByRole('button', { name: 'Sem garagem para todos (4)' }).click();
  await expect(page.locator('#grupo-lista input:checked')).toHaveCount(4);
  await page.locator('#grupo-sem').click();
  await expect(page.locator('#reenc-texto')).toHaveText('Reencaixe: 4 reservas mudaram de vaga · 4 saíram do overbooking');
  const a1 = await est(page);
  expect(a1.over).toEqual([]); expect(a1.sob).toBe(0);
  Object.keys(a1.vaga).filter(k => /^600/.test(k)).forEach(k => expect(a1.vaga[k]).toBe(a0.vaga[k])); // quem não precisava, não mexeu
  await page.locator('#reenc-ver').click();
  await expect(page.locator('.cell-span.reenc-foco')).toHaveCount(4);
  await expect(page.locator('.cell-span.reenc-foco').first()).toContainText('ESPERA');
  // um registro por carro + o log do reencaixe
  const log = await page.evaluate(() => window.montarEdicoesManuais(window.eval('ajustesMap'), [], {}));
  expect(log.filter(l => /Em grupo: Sem garagem/.test(l.texto || ''))).toHaveLength(4);
  expect(log.filter(l => l.evento === 'reencaixe')).toHaveLength(1);
  // reabrir o app mantém o mapa reencaixado
  await page.reload(); await page.waitForSelector('.cell-span');
  expect((await est(page)).vaga).toEqual(a1.vaga);
});
test('v1.5.10 Desfazer devolve o mapa EXATAMENTE como estava antes do reencaixe (status fica)', async ({ page }) => {
  await lotar(page);
  const a0 = await est(page);
  await abrirGrupoSouza(page);
  await page.getByRole('button', { name: 'Sem garagem para todos (4)' }).click();
  await page.locator('#grupo-sem').click();
  await page.locator('#reenc-desfazer').click();
  await expect(page.locator('#reenc-bar')).toBeHidden();
  const a2 = await est(page);
  expect(a2.over).toEqual(a0.over);
  const semGrupo = Object.fromEntries(Object.entries(a0.vaga).filter(([k]) => !/^61000/.test(k)));
  expect(a2.vaga).toEqual(semGrupo);
});
test('v1.5.10 ESCOLHER QUAIS: marca 1 apto → só ele sai, 1 sobe; e dá para confirmar de volta em grupo', async ({ page }) => {
  await lotar(page);
  await abrirGrupoSouza(page);
  await page.getByRole('button', { name: 'Escolher quais' }).click();
  await expect(page.locator('#grupo-sem')).toBeDisabled();
  await page.locator('#grupo-lista label', { hasText: 'Ap 303' }).click();
  await page.locator('#grupo-sem').click();
  await expect(page.locator('#reenc-texto')).toContainText('1 reserva mudou de vaga · 1 saiu do overbooking');
  let a = await est(page); expect(a.over).toHaveLength(3);
  expect(Object.keys(a.vaga).filter(k => /^61000/.test(k))).toHaveLength(3);
  await abrirGrupoSouza(page);
  await page.getByRole('button', { name: 'Escolher quais' }).click();
  await page.locator('#grupo-lista label', { hasText: 'Ap 303' }).click();
  await page.locator('#grupo-conf').click();
  await expect.poll(async () => (await est(page)).over.length).toBe(4); // grava no banco e só então redesenha
  a = await est(page); expect(a.sob).toBe(0); expect(a.over.filter(n => n === '61000')).toHaveLength(1); // voltou, mas sem tirar ninguém da vaga
});
test('v1.5.10 ARRASTE não dispara reencaixe e apaga o Desfazer antigo; 4ª e 5ª vaga extra funcionam', async ({ page }) => {
  await lotar(page);
  // as 4 do overbooking + 1 confirmada nas extras: EXTRA1..EXTRA5
  await page.evaluate(async () => {
    const cs = window.conjuntoCompleto().filter(r => /^6200/.test(String(r.nro))).concat(window.conjuntoCompleto().filter(r => String(r.nro) === '60000'));
    for (const r of cs) await window.colocarEmVagaExtra(window.chaveCarro(r));
  });
  let a = await est(page); expect(a.extras).toHaveLength(5); expect(a.over).toEqual([]);
  await expect(page.locator('[data-vaga="EXTRA5"] .cell-span')).toHaveCount(1);
  await expect(page.locator('#reenc-bar')).toBeHidden(); // colocar na extra é escolha do usuário: ninguém é puxado de volta
  // arrastar (núcleo do drop) para a vaga que a 60000 deixou: só a arrastada muda
  const antes = a.vaga;
  await page.evaluate(async () => {
    const r = window.conjuntoCompleto().find(x => String(x.nro) === '60001');
    const a = window.getUltimaAlocacao(); const i = a.linhasP.findIndex(l => !l.length), j = a.linhasG.findIndex(l => !l.length);
    await window.salvarAjuste(window.chaveCarro(r), i >= 0 ? 'P' + (i + 1) : 'G' + (j + 1));
  });
  a = await est(page); expect(a.extras).toHaveLength(5);
  expect(Object.keys(antes).filter(k => a.vaga[k] !== antes[k])).toHaveLength(1);
  // libera 1 vaga por status → uma das extras sobe
  await page.evaluate(async () => { await window.onStatusChange(window.chaveCarro(window.conjuntoCompleto().find(x => String(x.nro) === '60005')), 'sem_garagem'); });
  a = await est(page); expect(a.extras.length).toBeLessThan(5);
  await expect(page.locator('#reenc-texto')).toContainText('vaga extra');
});
test('v1.5.10 [CASO DA RECEPÇÃO] aguardando longa fixada à mão cede para a confirmada ao importar o relatório', async ({ page }) => {
  await lotar(page);
  const pdf = mkLotada().replace(bloco('60000', dias(1), dias(6), '100', 'WHATSAPP', 'GARAGEM PEQUENO', 'LOTA AX'), bloco('60000', dias(1), dias(12), '100', 'BOOKING', 'VERIFICAR', 'LOTA AX'));
  await page.evaluate(async () => { const r = window.conjuntoCompleto().find(x => String(x.nro) === '60000'); await window.salvarAjuste(window.chaveCarro(r), window.eval('layoutCongelado')[window.chaveCarro(r)].v); });
  await page.evaluate(async (t) => { await window.importarPDF(window.parsear(t)); }, pdf);
  const r = await page.evaluate(() => { const a = window.getUltimaAlocacao(); return a.overflow.map(x => [String(x.nro), x._statusEfetivo]); });
  expect(r).toContainEqual(['60000', 'aguardando']);
  expect(r.filter(x => x[1] !== 'aguardando')).toHaveLength(3); // eram 4 confirmadas fora; uma tomou a vaga da aguardando
});
