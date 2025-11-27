import React, { useState } from 'react';

function setPdfWorker() {
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
  }
}

async function extractTextFromPDF(file) {
  setPdfWorker();
  const pdfjsLib = window.pdfjsLib;
  if (!pdfjsLib) {
    throw new Error('pdfjsLib não encontrado. Verifique o script do PDF.js no index.html.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str);
    fullText += `${strings.join(' ')}\n`;
  }
  return fullText;
}

function getBetween(full, startLabel, endLabel) {
  const fullUpper = full.toUpperCase();
  const start = fullUpper.indexOf(startLabel.toUpperCase());
  if (start === -1) return '';
  const from = start + startLabel.length;
  let to;
  if (endLabel) {
    const end = fullUpper.indexOf(endLabel.toUpperCase(), from);
    to = end === -1 ? from + 80 : end;
  } else {
    to = from + 80;
  }
  return full.substring(from, to).replace(/\s+/g, ' ').trim();
}

function parseGuiaSIASS(text) {
  const upper = text.toUpperCase();

  let orgaoBloco = '';
  const idxOrgao = upper.indexOf('ÓRGÃO RESPONSÁVEL');
  if (idxOrgao !== -1) {
    const idxDadosServ = upper.indexOf('DADOS DO SERVIDOR', idxOrgao);
    orgaoBloco = text.substring(
      idxOrgao,
      idxDadosServ !== -1 ? idxDadosServ : idxOrgao + 300,
    );
  }

  let servidorBloco = '';
  const idxServ = upper.indexOf('DADOS DO SERVIDOR');
  if (idxServ !== -1) {
    const idxAut = upper.indexOf('AUTENTICIDADE', idxServ);
    servidorBloco = text.substring(
      idxServ,
      idxAut !== -1 ? idxAut : idxServ + 400,
    );
  }

  const result = {};

  if (orgaoBloco) {
    let nome = getBetween(orgaoBloco, 'Nome', 'Uorg Superior');
    if (!nome) {
      const match = text.match(/MINIST[ÉE]RIO[^,\n]+/i);
      if (match) nome = match[0].trim();
    }
    result.orgao_nome = nome;

    const municipio = getBetween(orgaoBloco, 'Município', 'UF');
    result.orgao_cidade = municipio;

    const uf = getBetween(orgaoBloco, 'UF', 'Telefone');
    result.orgao_uf = uf;

    const telMatch = orgaoBloco.match(/\(?\d{2}\)?\s?\d{4,5}-?\d{4}/);
    result.orgao_telefone = telMatch ? telMatch[0] : '';
  }

  if (servidorBloco) {
    result.servidor_nome = getBetween(servidorBloco, 'Nome', 'Sexo');
    result.servidor_sexo = getBetween(servidorBloco, 'Sexo', 'CPF');

    let cpf = getBetween(servidorBloco, 'CPF', 'Data de Nascimento');
    if (!cpf) {
      const cpfs = servidorBloco.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g) || [];
      cpf = cpfs[cpfs.length - 1] || '';
    }
    result.servidor_cpf = cpf;

    let nasc = getBetween(servidorBloco, 'Data de Nascimento', 'RG');
    const nascMatch = nasc.match(/\d{2}\/\d{2}\/\d{4}/);
    result.servidor_nascimento = nascMatch ? nascMatch[0] : nasc;

    let rg = getBetween(servidorBloco, 'RG', '');
    rg = rg.replace(/[^\w\/. -]+$/g, '').trim();
    result.servidor_rg = rg;
  }

  return result;
}

const mapping = [
  { key: 'orgao_nome', label: 'Órgão responsável - Nome' },
  { key: 'orgao_cidade', label: 'Órgão responsável - Cidade' },
  { key: 'orgao_uf', label: 'Órgão responsável - UF' },
  { key: 'orgao_telefone', label: 'Órgão responsável - Telefone' },
  { key: 'servidor_nome', label: 'Servidor - Nome' },
  { key: 'servidor_sexo', label: 'Servidor - Sexo' },
  { key: 'servidor_nascimento', label: 'Servidor - Data de Nascimento' },
  { key: 'servidor_cpf', label: 'Servidor - CPF' },
  { key: 'servidor_rg', label: 'Servidor - RG' },
];

export default function App() {
  const [status, setStatus] = useState({ type: '', message: 'Aguardando arquivo...' });
  const [rawText, setRawText] = useState('');
  const [fields, setFields] = useState(mapping.map((m) => ({ ...m, value: '' })));

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setStatus({ type: '', message: 'Lendo PDF, aguarde...' });
    setRawText('');
    setFields(mapping.map((m) => ({ ...m, value: '' })));

    try {
      const text = await extractTextFromPDF(file);
      setRawText(text || '[nenhum texto extraído]');
      const result = parseGuiaSIASS(text);
      const newFields = mapping.map((m) => ({
        ...m,
        value: result[m.key] || '',
      }));
      setFields(newFields);
      setStatus({ type: 'ok', message: 'PDF lido. Confira os campos e copie para o sistema.' });
    } catch (err) {
      console.error(err);
      setStatus({
        type: 'err',
        message: 'Erro ao ler o PDF. Talvez o arquivo seja só imagem (scan).',
      });
      setRawText(
        'Erro ao processar o PDF. Veja o console do navegador (F12 → Console).',
      );
    }
  };

  const copyOne = async (value, onDone) => {
    try {
      await navigator.clipboard.writeText(value || '');
      onDone(true);
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert('Não consegui copiar automaticamente. Selecione o texto e use Ctrl + C.');
      onDone(false);
    }
  };

  const copyAll = async () => {
    const lines = fields.map((f) => `${f.label}: ${f.value}`.trim());
    const textToCopy = lines.join('\n');
    try {
      await navigator.clipboard.writeText(textToCopy);
      setStatus({ type: 'ok', message: 'Todos os campos foram copiados para a área de transferência.' });
      setTimeout(
        () => setStatus((prev) => ({ ...prev, message: 'PDF lido. Confira os campos e copie para o sistema.' })),
        1500,
      );
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert('Não consegui copiar automaticamente. Selecione o texto e use Ctrl + C.');
    }
  };

  const updateField = (key, value) => {
    setFields((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));
  };

  return (
    <div className="app">
      <div>
        <h1>
          <span>📎</span>
          Guia SIASS → Campos do Sistema
        </h1>
        <p className="subtitle">
          Envie o PDF da guia; o app tenta ler os dados principais e monta os campos
          prontos para você copiar e colar no sistema (Nome, CPF, data, órgão etc.).
        </p>

        <div className="card">
          <div className="card-header">
            <div className="card-title">1. Enviar PDF da Guia</div>
            <span className="badge">Leitura no navegador</span>
          </div>
          <input
            type="file"
            className="file-input"
            accept="application/pdf"
            onChange={handleFileChange}
          />
          <div className="status">
            <span className={`status-dot ${status.type === 'ok' ? 'ok' : ''} ${status.type === 'err' ? 'err' : ''}`} />
            <span>{status.message}</span>
          </div>

          <details>
            <summary>Ver texto bruto extraído (debug)</summary>
            <pre>{rawText}</pre>
          </details>
        </div>
      </div>

      <div>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">2. Campos mapeados para o sistema</div>
              <div className="section-title">Copie e cole nos campos da tela da Guia</div>
            </div>
            <button type="button" className="btn btn-small" onClick={copyAll}>
              Copiar tudo (linha por linha)
            </button>
          </div>

          <div className="pill" style={{ marginBottom: 8 }}>
            <span>⚠️</span>
            <span>
              Se algum campo vier vazio, é só digitar manualmente ou ajustar as palavras-chave
              no código.
            </span>
          </div>

          <div className="fields">
            {fields.map((f) => (
              <div key={f.key} className="field">
                <div className="field-label">{f.label}</div>
                <input
                  type="text"
                  value={f.value}
                  onChange={(e) => updateField(f.key, e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => {
                    copyOne(f.value, (ok) => {
                      if (!ok) return;
                    });
                  }}
                >
                  Copiar
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
