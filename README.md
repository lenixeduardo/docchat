# DocChat

Aplicativo web em **Next.js + TypeScript + Tailwind CSS** integrado à **Gemini API** (`@google/genai`, modelo `gemini-helium`) para conversar com arquivos **CSV, PDF e Word (.docx)**.

## Funcionalidades
- Upload por drag-and-drop ou seleção de múltiplos arquivos `.csv`, `.pdf` e `.docx` (até 15 MB).
- **CSV:** detecção automática de tipos de coluna, suporte a separador `,` ou `;` e decimais no padrão brasileiro, estatísticas exatas, agrupamentos pré-calculados, prévia pesquisável e gráficos inline.
- **PDF e Word (.docx):** extração por página/seção com busca lexical (RAG) e citações de fonte.
- **Chat em streaming** com guardrails anti-alucinação, sugestões automáticas de perguntas, cópia de resposta, exportação em Markdown/PDF e modo claro/escuro.

## Deploy na Vercel (1 clique)
1. Importe este repositório em [vercel.com/new](https://vercel.com/new).
2. Em **Environment Variables**, adicione:
   - `GEMINI_API_KEY` = sua chave da [Google AI Studio](https://aistudio.google.com/apikey)
3. Clique em **Deploy**.

## Rodar localmente
```bash
npm install
cp .env.example .env.local
# Preencha GEMINI_API_KEY em .env.local
npm run dev
```
