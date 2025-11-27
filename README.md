# Guia SIASS → Campos do Sistema (Vite + React)

Projeto em React para ler o PDF da guia do SIASS, extrair os dados principais
(Nome, CPF, data de nascimento, órgão, cidade, UF, telefone, etc.) e mostrar
em uma tela com campos prontos para copiar/colar no sistema.

## Como rodar local

```bash
npm install
npm run dev
```

Depois abre o endereço que o Vite mostrar (geralmente `http://localhost:5173`).

## Como usar

1. Clique em **Escolher arquivo** e selecione a guia em PDF.
2. O app tenta ler o texto com **PDF.js** no próprio navegador.
3. Os campos mapeados aparecem à direita com botão **Copiar**.
4. Cole cada campo no sistema da guia, ou use **Copiar tudo** para copiar todas
   as linhas de uma vez.

> Se o PDF for somente imagem (scan sem texto), será necessário usar OCR
> em uma versão futura (ex.: Tesseract.js).

## Deploy no GitHub + Vercel

1. Crie um repositório no GitHub e faça _push_ desta pasta.
2. No Vercel:
   - clique em **New Project**
   - importe o repositório do GitHub
   - ele vai detectar **Vite** automaticamente
   - `npm run build` é o comando de build padrão
3. Deploy pronto. O app vai abrir direto no navegador, sem servidor backend.
