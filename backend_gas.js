// =====================================================================
// CONFIGURAÇÕES GERAIS (Preencha com seus dados antes de rodar)
// =====================================================================
// ID da planilha principal do banco de dados
const SPREADSHEET_ID = 'COLOQUE_AQUI_O_ID_DA_SUA_PLANILHA_PRINCIPAL';
// ID da planilha externa de Relatórios
const REPORT_SPREADSHEET_ID = 'COLOQUE_AQUI_O_ID_DA_PLANILHA_DE_RELATORIOS';
// E-mail do administrador para receber feedbacks do sistema
const ADMIN_EMAIL = 'admin@suaempresa.com.br';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Controle de Caminhões')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// --- UTILITÁRIOS ---
function obterDataFormatada() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
}

function normalizeString(str) {
  if (!str) return "";
  return str.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/**
 * Função OTIMIZADA de busca de chaves
 */
function encontrarChaveCorrespondente(header, objetoDados) {
  const headerNorm = normalizeString(header);
  const chaves = Object.keys(objetoDados);
  
  // 1. Tenta encontrar chave exata normalizada
  let match = chaves.find(k => normalizeString(k) === headerNorm);
  if (match) return match;

  // 2. Tenta variações sem underscore ou espaço
  const headerClean = headerNorm.replace(/[\s_]+/g, '');
  match = chaves.find(k => normalizeString(k).replace(/[\s_]+/g, '') === headerClean);
  if (match) return match;
  
  return null;
}

// =====================================================================
// VERIFICAÇÃO DE BLOQUEIOS EM LOTE (PERFORMANCE)
// =====================================================================
function verificarBloqueio(motorista, cavalo, carreta) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetBloqueios = ss.getSheetByName('Bloqueios');
  
  if (!sheetBloqueios) return;

  // MELHORIA: getValues() em vez de getDisplayValues()
  const data = sheetBloqueios.getDataRange().getValues();
  if (data.length < 2) return; 

  const motNorm = motorista ? motorista.toString().toUpperCase().trim() : '';
  const cavNorm = cavalo ? cavalo.toString().toUpperCase().trim() : '';
  const carNorm = carreta ? carreta.toString().toUpperCase().trim() : '';

  for (let i = 1; i < data.length; i++) {
    const nomeBloqueado = data[i][0] ? data[i][0].toString().toUpperCase().trim() : '';
    const placaBloqueada = data[i][1] ? data[i][1].toString().toUpperCase().trim() : '';
    const motivo = data[i][2] ? data[i][2].toString().trim() : 'Motivo não informado';

    // 1. Validação por Nome
    if (motNorm && nomeBloqueado && nomeBloqueado !== '-' && motNorm === nomeBloqueado) {
      throw new Error(`MOTORISTA BLOQUEADO. Motivo: ${motivo}`);
    }

    // 2. Validação por Placa
    if (placaBloqueada && placaBloqueada !== '-' && placaBloqueada.length > 3) {
      if ((cavNorm && cavNorm === placaBloqueada) || (carNorm && carNorm.includes(placaBloqueada))) {
        throw new Error(`VEÍCULO BLOQUEADO (Placa: ${placaBloqueada}). Motivo: ${motivo}`);
      }
    }
  }
}

function getTodosCaminhoes() {
    return {
        aguardando: getCaminhoes('Aguardando'),
        presentes: getCaminhoes('Dentro da Empresa'),
        saidasRecentes: getSaidasRecentes() 
    };
}

/**
 * Função OTIMIZADA: Busca apenas nas últimas 500 linhas e usa getValues (MUITO mais rápido)
 */
function getSaidasRecentes() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Histórico');
  if (!sheet) return [];
  
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const lastCol = sheet.getLastColumn();
  
  // OTIMIZAÇÃO: Busca o cabeçalho separado e restringe as linhas de leitura da base de dados.
  const limit = Math.min(lastRow - 1, 500); 
  const startRow = lastRow - limit + 1;

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const data = sheet.getRange(startRow, 1, limit, lastCol).getValues(); 

  const result = [];
  const headerKeysMapped = headers.map(h => normalizeString(h).replace(/\s+/g, '_'));
  
  const saidaIndex = headerKeysMapped.indexOf('saida');
  const obsIndex = headerKeysMapped.indexOf('observacoes');
  if (saidaIndex === -1) return [];

  const agora = new Date();
  const dezMinutosAtras = new Date(agora.getTime() - 10 * 60000); 

  // Lê de baixo para cima
  for (let i = data.length - 1; i >= 0; i--) {
    const row = data[i];
    let dataSaida = row[saidaIndex];
    const obsStr = obsIndex > -1 ? (row[obsIndex] || '').toString() : '';
    
    const isTransicao = obsStr.includes('[OPERAÇÃO FINALIZADA - TRANSIÇÃO]');
    if (!dataSaida || isTransicao) continue;

    // Converte para objeto Date caso getValues() traga como String
    if (!(dataSaida instanceof Date)) {
        const str = dataSaida.toString();
        const partes = str.split(/[\s/:-]+/);
        if (str.includes('/') && partes.length >= 6) {
            dataSaida = new Date(partes[2], partes[1] - 1, partes[0], partes[3], partes[4], partes[5]);
        } else if (str.includes('-') && partes.length >= 6) {
            dataSaida = new Date(partes[0], partes[1] - 1, partes[2], partes[3], partes[4], partes[5]);
        } else {
            dataSaida = new Date(str);
        }
    }

    if (dataSaida instanceof Date && !isNaN(dataSaida)) {
        if (dataSaida >= dezMinutosAtras && dataSaida <= agora) {
            const obj = {};
            for (let index = 0; index < headerKeysMapped.length; index++) {
                let key = headerKeysMapped[index]; 
                let val = row[index];
                
                // Formata datas de volta para string pra não quebrar o HTML do front-end
                if (val instanceof Date) {
                    val = Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
                }
                obj[key] = val !== null && val !== undefined ? val.toString() : "";
            }
            if(obj.id) result.push(obj);
        } else if (dataSaida < dezMinutosAtras) {
            // Buffer de tolerância antes de parar o loop
            if (data.length - i > 20) break;
        }
    }
  }
  return result;
}

/**
 * Função OTIMIZADA de Leitura: Abandono de getDisplayValues() para getValues()
 */
function getCaminhoes(sheetName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  
  const data = sheet.getDataRange().getValues(); // MUITO MAIS RÁPIDO
  if (data.length < 2) return [];

  const headers = data[0]; 
  const result = [];
  
  const headerKeysMapped = headers.map(h => normalizeString(h).replace(/\s+/g, '_'));

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const obj = {};
    for (let index = 0; index < headerKeysMapped.length; index++) {
        let key = headerKeysMapped[index]; 
        let val = row[index];
        
        // Conversão obrigatória para que o JSON vá formatado corretamente para o Front
        if (val instanceof Date) {
             if (key === 'validade') {
                 val = Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy");
             } else {
                 val = Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
             }
        }
        obj[key] = val !== null && val !== undefined ? val.toString() : "";
    }
    if(obj.id) result.push(obj);
  }
  return result;
}

// --- SALVAMENTO E EDIÇÃO ---
function salvarCaminhao(dados) {
    verificarBloqueio(dados.motorista, dados.cavalo, dados.carreta);

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Aguardando');
    
    const ops = dados.operacoes || [];
    if(ops.length > 0) {
        const opPrincipal = ops[0];
        Object.assign(dados, opPrincipal);
        
        const fila = ops.slice(1);
        dados.fila_operacoes = JSON.stringify(fila);
        
        if (fila.length > 0) {
            let obsTexto = (dados.observacoes || "").toUpperCase();
            obsTexto = obsTexto.replace(/\[PRÓXIMAS:.*?\]/g, "").trim();
            const resumo = fila.map((o, i) => `(OP ${i+2}: ${o.operacao} ${o.divisao})`).join(" ");
            dados.observacoes = `${obsTexto} [PRÓXIMAS: ${resumo}]`.trim();
        }
    }

    dados.usuario = Session.getActiveUser().getEmail();
    dados.data_registro = obterDataFormatada();
    dados.registrar_chegada = obterDataFormatada();

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    
    let idxFila = headers.findIndex(h => normalizeString(h) === 'fila_operacoes');
    if(idxFila === -1) {
        sheet.getRange(1, headers.length + 1).setValue('fila_operacoes');
        headers.push('fila_operacoes');
    }

    const row = headers.map(h => {
        const k = encontrarChaveCorrespondente(h, dados);
        let val = k ? dados[k] : '';
        const hNorm = normalizeString(h);
        if(hNorm !== 'id' && hNorm !== 'usuario' && hNorm !== 'fila_operacoes') {
             val = val.toString().toUpperCase();
        }
        return val;
    });

    sheet.appendRow(row);
    return { success: true };
}

function editarCaminhao(id, status, dados) {
    verificarBloqueio(dados.motorista, dados.cavalo, dados.carreta);

    const sheetName = (status && status.toLowerCase() === 'aguardando') ? 'Aguardando' : 'Dentro da Empresa';
    
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(sheetName);
    const data = sheet.getDataRange().getValues(); // Otimizado
    
    const headers = data[0];
    const idIndex = headers.findIndex(h => normalizeString(h) === 'id');
    
    if (idIndex === -1) throw new Error(`Coluna 'ID' não encontrada na aba ${sheetName}.`);

    let rowIndex = -1;
    for(let i=1; i<data.length; i++) {
        // AJUSTE CIRÚRGICO: Validação robusta de string e trim para ignorar espaços ou tipos nativos diferentes
        if(data[i][idIndex] != null && data[i][idIndex].toString().trim() === id.toString().trim()) { 
            rowIndex = i + 1; 
            break; 
        }
    }
    
    if(rowIndex === -1) {
        throw new Error(`ID não encontrado na aba ${sheetName}. Verifique se o veículo já saiu ou mudou de status.`);
    }

    const ops = dados.operacoes || [];
    if(ops.length > 0) {
        Object.assign(dados, ops[0]);
        const fila = ops.slice(1);
        dados.fila_operacoes = JSON.stringify(fila);
        
        let obsTexto = (dados.observacoes || "").toUpperCase();
        obsTexto = obsTexto.replace(/\[PRÓXIMAS:.*?\]/g, "").trim();
        
        if (fila.length > 0) {
            const resumo = fila.map((o, i) => `(OP ${i+2}: ${o.operacao} ${o.divisao})`).join(" ");
            dados.observacoes = `${obsTexto} [PRÓXIMAS: ${resumo}]`.trim();
        } else {
            dados.observacoes = obsTexto;
        }
    }

    const headersRaw = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    
    if(!headersRaw.some(h => normalizeString(h) === 'fila_operacoes')) {
         sheet.getRange(1, headersRaw.length + 1).setValue('fila_operacoes');
         headersRaw.push('fila_operacoes');
    }

    const rowValues = headersRaw.map(h => {
        const k = encontrarChaveCorrespondente(h, dados);
        if(k) {
             let val = dados[k];
             const hNorm = normalizeString(h);
             if(hNorm !== 'id' && hNorm !== 'usuario' && hNorm !== 'fila_operacoes') {
                 val = val ? val.toString().toUpperCase() : '';
             }
             return val;
        }
        
        const colIdx = headers.indexOf(h);
        if (colIdx > -1) {
            let oldVal = data[rowIndex-1][colIdx];
            // Reconverte as datas da linha antiga pra string antes do BatchWrite
            if (oldVal instanceof Date) oldVal = Utilities.formatDate(oldVal, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
            return oldVal;
        }
        
        const colIdxNorm = headers.findIndex(head => normalizeString(head) === normalizeString(h));
        if (colIdxNorm > -1) {
            let oldVal = data[rowIndex-1][colIdxNorm];
            if (oldVal instanceof Date) oldVal = Utilities.formatDate(oldVal, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
            return oldVal;
        }
        return '';
    });

    sheet.getRange(rowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    return { success: true };
}

// --- TRANSIÇÃO DE OPERAÇÃO ---
function realizarTransicao(id, responsavel) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetAtual = ss.getSheetByName('Dentro da Empresa');
    const sheetHist = ss.getSheetByName('Histórico');

    const data = sheetAtual.getDataRange().getValues();
    const headers = data[0];
    
    const idIndex = headers.findIndex(h => normalizeString(h) === 'id');
    if (idIndex === -1) throw new Error("Coluna 'ID' não encontrada na planilha.");

    const filaIndex = headers.findIndex(h => normalizeString(h) === 'fila_operacoes');

    let rowIndex = -1;
    for(let i=1; i<data.length; i++) {
        // AJUSTE CIRÚRGICO: Proteção de tipo e espaços
        if(data[i][idIndex] != null && data[i][idIndex].toString().trim() === id.toString().trim()) { 
            rowIndex = i + 1; 
            break; 
        }
    }

    if(rowIndex === -1) throw new Error('Caminhão não encontrado');
    if(filaIndex === -1) throw new Error('Coluna fila_operacoes não encontrada. Edite o caminhão primeiro.');

    const rowValues = sheetAtual.getRange(rowIndex, 1, 1, headers.length).getValues()[0];
    const filaJson = rowValues[filaIndex];
    let fila = [];
    try { fila = JSON.parse(filaJson); } catch(e) {}

    if(fila.length === 0) throw new Error('Sem operações na fila');

    const caminhaoAtual = {};
    headers.forEach((h, i) => {
        let k = normalizeString(h).replace(/\s+/g, '_');
        let val = rowValues[i];
        if (val instanceof Date) val = Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
        caminhaoAtual[k] = val;
    });
    
    caminhaoAtual.saida = obterDataFormatada();
    caminhaoAtual.responsavel = responsavel ? responsavel.toUpperCase() : 'TRANSIÇÃO SISTEMA';
    caminhaoAtual.observacoes = (caminhaoAtual.observacoes || '') + " [OPERAÇÃO FINALIZADA - TRANSIÇÃO]";

    salvarHistorico(sheetHist, caminhaoAtual);

    const proximaOp = fila.shift(); 
    
    const mapColunas = {};
    headers.forEach((h, i) => {
        const hNorm = normalizeString(h);
        if(['operacao', 'setor', 'divisao', 'fornecedor', 'nota_fiscal', 'ordem_coleta'].includes(hNorm)) {
            mapColunas[hNorm] = i;
        }
    });

    Object.keys(proximaOp).forEach(key => {
        const kNorm = normalizeString(key);
        if(mapColunas[kNorm] !== undefined && proximaOp[key]) {
             rowValues[mapColunas[kNorm]] = proximaOp[key].toString().toUpperCase();
        }
    });

    rowValues[filaIndex] = JSON.stringify(fila);
    
    const obsIndex = headers.findIndex(h => normalizeString(h) === 'observacoes');
    if(obsIndex > -1) {
         let obs = rowValues[obsIndex] || "";
         obs = obs.replace(/\[PRÓXIMAS:.*?\]/g, "").trim(); 
         
         if (fila.length > 0) {
             const resumo = fila.map((o, i) => `(OP ${i+2}: ${o.operacao} ${o.divisao})`).join(" ");
             obs = `${obs} [INICIANDO OP: ${proximaOp.operacao}] [RESTANTES: ${resumo}]`.trim();
         } else {
             obs = `${obs} [INICIANDO OP: ${proximaOp.operacao}]`.trim();
         }
         
         rowValues[obsIndex] = obs;
    }

    sheetAtual.getRange(rowIndex, 1, 1, rowValues.length).setValues([rowValues]);

    return { success: true };
}

function salvarHistorico(sheetHist, dados) {
    const headers = sheetHist.getRange(1, 1, 1, sheetHist.getLastColumn()).getValues()[0];
    const row = headers.map(h => {
        const k = encontrarChaveCorrespondente(h, dados);
        return k ? dados[k] : '';
    });
    sheetHist.appendRow(row);
}

// --- FUNÇÕES DE MOVIMENTAÇÃO ---
function registrarEntrada(id, resp, opIndex) {
    return moverLinha(id, 'Aguardando', 'Dentro da Empresa', { responsavel: resp.toUpperCase(), entrada: obterDataFormatada() }); 
}

function retornarParaAguardando(id) { 
    return moverLinha(id, 'Dentro da Empresa', 'Aguardando', { 
        entrada: '', 
        responsavel: '',
        status_inspecao: '',
        reporte_enviado: ''
    }); 
}

function registrarSaida(id) { 
    return moverLinha(id, 'Dentro da Empresa', 'Histórico', { saida: obterDataFormatada() }); 
}

function desfazerSaida(id) {
    return moverLinha(id, 'Histórico', 'Dentro da Empresa', { saida: '' });
}

function registrarDispensa(id, r, m) { 
    return moverLinha(id, 'Aguardando', 'Histórico', { saida: obterDataFormatada(), responsavel: r.toUpperCase(), observacoes: `DISPENSA: ${m.toUpperCase()}` }); 
}

function moverLinha(id, origemNome, destinoNome, extras) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const origem = ss.getSheetByName(origemNome);
    const destino = ss.getSheetByName(destinoNome);
    const data = origem.getDataRange().getValues();
    
    const headers = data[0];
    const idIdx = headers.findIndex(h => normalizeString(h) === 'id');
    if (idIdx === -1) throw new Error("Coluna 'ID' não encontrada na planilha origem.");
    
    let rowIdx = -1;
    for(let i=1; i<data.length; i++) { 
        // AJUSTE CIRÚRGICO: Proteção de tipo e espaços
        if(data[i][idIdx] != null && data[i][idIdx].toString().trim() === id.toString().trim()) { 
            rowIdx = i + 1; 
            break; 
        } 
    }
    
    if(rowIdx === -1) throw new Error('ID não encontrado na movimentação.');

    const rowVals = origem.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
    const obj = {};
    headers.forEach((h, i) => {
        let k = normalizeString(h).replace(/\s+/g, '_'); 
        let val = rowVals[i];
        if (val instanceof Date) val = Utilities.formatDate(val, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
        obj[k] = val;
    });
    
    Object.assign(obj, extras);

    let destHeadersRaw = destino.getRange(1, 1, 1, destino.getLastColumn()).getValues()[0];
    
    if (obj['fila_operacoes'] && obj['fila_operacoes'] !== '' && obj['fila_operacoes'] !== '[]') {
        const hasFilaCol = destHeadersRaw.some(h => normalizeString(h) === 'fila_operacoes');
        if (!hasFilaCol) {
            destino.getRange(1, destHeadersRaw.length + 1).setValue('fila_operacoes');
            destHeadersRaw.push('fila_operacoes');
        }
    }

    const newRow = destHeadersRaw.map(h => {
        const k = encontrarChaveCorrespondente(h, obj);
        return k ? obj[k] : '';
    });

    destino.appendRow(newRow);
    origem.deleteRow(rowIdx);
    return { success: true };
}

function getListaFornecedores(tipo) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Fornecedores');
  if(!sheet) return [];
  const col = (tipo === 'Carga') ? 4 : 3; 
  const data = sheet.getRange(2, col, sheet.getLastRow(), 1).getValues();
  
  // <-- [CORREÇÃO] Substitui barras com espaços por barras simples para não quebrar a string.
  const nomesTratados = data.flat().filter(String).map(n => n.toString().replace(/\s*\/\s*/g, '/'));
  return [...new Set(nomesTratados)].sort();
}

function getFornecedorPorCNPJ(cnpj) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Fornecedores');
    if(!sheet) return null;
    const data = sheet.getDataRange().getValues();
    
    const cLimpo = cnpj.replace(/\D/g, '');
    const raizEscaneada = cLimpo.substring(0, 8);

    for(let i=1; i<data.length; i++) {
        let rowCnpj = data[i][0] ? data[i][0].toString().replace(/\D/g, '') : '';
        
        // CORREÇÃO: Se o Sheets cortou os zeros à esquerda, preenchemos de volta até ter 14 dígitos para não quebrar a busca
        if (rowCnpj.length > 0 && rowCnpj.length < 14) {
             rowCnpj = rowCnpj.padStart(14, '0');
        }

        if (rowCnpj.length >= 8) {
            const raizPlanilha = rowCnpj.substring(0, 8);
            if (rowCnpj === cLimpo || raizPlanilha === raizEscaneada) {
                let nomeFornecedor = data[i][2];
                // <-- [CORREÇÃO] Garante que um "S / A" não quebre a lista ao voltar pro front-end
                return nomeFornecedor ? nomeFornecedor.toString().replace(/\s*\/\s*/g, '/') : null; 
            }
        }
    }
    return null;
}

function salvarNovoFornecedor(cnpj, nome) {
    if (!nome) return;
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Fornecedores');
    if (!sheet) return;
    
    const cnpjFormatado = cnpj ? `'${cnpj}` : '';
    // <-- [CORREÇÃO] Salva na planilha já filtrado.
    const nomeSeguro = nome.toUpperCase().replace(/\s*\/\s*/g, '/');
    sheet.appendRow([cnpjFormatado, 'CADASTRADO VIA SISTEMA WEB', nomeSeguro, '']);
}

/**
 * Função OTIMIZADA de Sugestão de Motorista: getValues e formatação
 */
function getMotoristaData(term) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Histórico');
    
    if (!sheet) return [];
    
    const NUM_ROWS_TO_CHECK = 2000;
    const lastRow = sheet.getLastRow();
    
    if (lastRow < 2) return [];

    const startRow = Math.max(2, lastRow - NUM_ROWS_TO_CHECK + 1);
    const numRows = lastRow - startRow + 1;
    
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    
    const map = {};
    headers.forEach((h, i) => {
        const key = normalizeString(h).replace(/\s+/g, '_');
        map[key] = i;
    });

    const data = sheet.getRange(startRow, 1, numRows, sheet.getLastColumn()).getValues(); // MUITO MAIS RÁPIDO
    data.reverse();

    const termLower = term.toLowerCase();
    const resultadosUnicos = new Map();

    for (let i = 0; i < data.length; i++) {
        if (resultadosUnicos.size >= 10) break;

        const row = data[i];
        const motorista = row[map['motorista']] || '';
        
        if (motorista.toString().toLowerCase().includes(termLower)) {
            if (!resultadosUnicos.has(motorista)) {
                
                // Formatação manual da validade caso seja Data
                let validadeFormatada = row[map['validade']];
                if(validadeFormatada instanceof Date) {
                    validadeFormatada = Utilities.formatDate(validadeFormatada, Session.getScriptTimeZone(), "dd/MM/yyyy");
                } else {
                    validadeFormatada = validadeFormatada ? validadeFormatada.toString() : '';
                }

                resultadosUnicos.set(motorista, {
                    motorista: motorista,
                    transportadora: row[map['transportadora']] || '',
                    cnh: row[map['cnh']] || '',
                    validade: validadeFormatada,
                    celular: row[map['celular']] || '',
                    cavalo: row[map['cavalo']] || '',
                    carreta: row[map['carreta']] || '',
                    modelo: row[map['modelo']] || '',
                    ano: row[map['ano']] || '',
                    tipo_veiculo: row[map['tipo_veiculo']] || ''
                });
            }
        }
    }

    return Array.from(resultadosUnicos.values());
}

function processarRelatorio(data) {
  const ssRep = SpreadsheetApp.openById(REPORT_SPREADSHEET_ID);
  const sheet = ssRep.getSheetByName('Relatórios') || ssRep.insertSheet('Relatórios');

  const mapNaoConformidades = {
    'fumaca': 'Teste de fumaça',
    'faixa': 'Sem Faixa Refletiva',
    'vazamento': 'Vazamento',
    'buzina': 'Sem buzina',
    'pneus': 'Pneus em mau estado',
    'luzes': 'Luzes defeituosas',
    'condicoes': 'Más condições gerais',
    'calcos': 'Sem calços',
    'sirene': 'Sem Sirene de ré',
    'epis': 'Sem EPIs',
    'ordem_coleta': 'Sem ordem de coleta'
  };

  let listaIrregularidades = [];
  for (let key in mapNaoConformidades) {
    if (data[key]) {
      listaIrregularidades.push(mapNaoConformidades[key]);
    }
  }
  const stringNaoConformidades = listaIrregularidades.join(', ');

  let linksFotos = "";
  if (data.photos && data.photos.length > 0) {
    linksFotos = salvarFotosNoDrive(data.photos, data.placa, data.motorista);
  }

  const row = [
    data.data,                   
    data.hora,                   
    data.motorista,              
    data.transportadora,         
    data.placa,                  
    data.operacao,               
    data.destino,                
    stringNaoConformidades,      
    data.responsavel,            
    data.desfecho,               
    linksFotos,                  
    Session.getActiveUser().getEmail(), 
    data.liberadoPor || ""       
  ];

  sheet.appendRow(row);

  const ssLocal = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetMain = ssLocal.getSheetByName('Dentro da Empresa');
  
  const d = sheetMain.getDataRange().getValues();
  const h = d[0];
  const idIdx = h.findIndex(x => normalizeString(x) === 'id');
  
  let statIdx = h.findIndex(x => normalizeString(x) === 'status_inspecao');
  if (statIdx === -1) statIdx = h.findIndex(x => normalizeString(x).includes('status'));
  
  let reportadoIdx = h.findIndex(x => normalizeString(x) === 'reporte_enviado');
  
  // --- NOVA LÓGICA: Encontrar a coluna de horário da vistoria ---
  let horaInspecaoIdx = h.findIndex(x => normalizeString(x) === 'inicio_inspecao' || normalizeString(x) === 'horario_inspecao' || normalizeString(x) === 'hora_inspecao' || normalizeString(x) === 'horario_vistoria' || normalizeString(x) === 'data_inspecao');

  // [OTIMIZADO] Agrupamento de Atualizações no processar Relatório via Batch setValues()
  for(let i=1; i<d.length; i++) {
      // AJUSTE CIRÚRGICO: Proteção de tipo e espaços
      if(d[i][idIdx] != null && d[i][idIdx].toString().trim() === data.report_id_caminhao.toString().trim()) {
          const rowMemoria = d[i];
          let updated = false;

          if(statIdx > -1) {
              const novoStatus = data.desfecho === 'Não Liberado' ? 'REPROVADO' : 'LIBERADO COM RESSALVA';
              rowMemoria[statIdx] = novoStatus;
              updated = true;
          }
          if(reportadoIdx > -1) {
              rowMemoria[reportadoIdx] = 'Sim';
              updated = true;
          }
          
          // --- NOVA LÓGICA: Preencher o horário da vistoria ---
          if(horaInspecaoIdx > -1) {
              rowMemoria[horaInspecaoIdx] = obterDataFormatada();
              updated = true;
          }
          
          if(updated) {
              // Aplica todas as modificações da linha numa única chamada para a API
              sheetMain.getRange(i+1, 1, 1, rowMemoria.length).setValues([rowMemoria]);
          }
          break;
      }
  }
  
  return { success: true };
}

/**
 * Função de Salvamento no Google Drive robusta.
 */
function salvarFotosNoDrive(photosBase64, placa, motorista) {
  try {
    const folderName = "Evidencias_Caminhoes";
    let folder;
    
    const folders = DriveApp.getFoldersByName(folderName);
    if (folders.hasNext()) {
      folder = folders.next();
    } else {
      try {
          folder = DriveApp.createFolder(folderName);
      } catch(folderError) {
          Utilities.sleep(500);
          folder = DriveApp.getFoldersByName(folderName).next();
      }
    }
    
    let urls = [];
    const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd_HHmmss");
    
    photosBase64.forEach((base64, index) => {
      const parts = base64.split(",");
      const contentType = parts[0].split(":")[1].split(";")[0];
      const data = Utilities.base64Decode(parts[1]);
      const blob = Utilities.newBlob(data, contentType, `${placa}_${dateStr}_${index + 1}.jpg`);
      
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      urls.push(file.getUrl());
    });
    
    return urls.join(", ");
  } catch (e) {
    console.error("Erro ao salvar fotos: " + e.toString());
    return "Erro ao salvar fotos no Drive. O registro foi salvo.";
  }
}

// =====================================================================
// ENVIO DE FEEDBACK / SUGESTÕES
// =====================================================================
function enviarEmailFeedback(dados) {
  let usuarioLogado = 'Não identificado';
  
  try {
    const email = Session.getActiveUser().getEmail();
    if (email) usuarioLogado = email;
  } catch(e) {}
  
  const assunto = `[Gestão de Caminhões] ${dados.tipo || 'Feedback'} Reportado`;
  const corpo = `Olá Administrador,

Um novo feedback foi enviado através da Ferramenta Gestão de Caminhões.

Detalhes do Reporte:
---------------------------------------------------------
Tipo: ${dados.tipo || 'Não especificado'}
Usuário Reportante: ${usuarioLogado}
Data/Hora: ${obterDataFormatada()}

Mensagem/Descrição:
${dados.mensagem || 'Nenhuma mensagem fornecida.'}
---------------------------------------------------------

Atenciosamente,
Sistema Automático de Controle de Caminhões`;

  try {
    MailApp.sendEmail(ADMIN_EMAIL, assunto, corpo);
    return { success: true };
  } catch (e) {
    throw new Error("Falha ao enviar e-mail: " + e.message);
  }
}