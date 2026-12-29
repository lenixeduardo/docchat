import { NextResponse } from "next/server";
import { buildCsvContextForQuestion } from "@/lib/csv-engine";
import { buildTextDocContext } from "@/lib/doc-parsers";
import { getStoredDocument } from "@/lib/document-store";
import { GEMINI_MODEL, getGeminiClient } from "@/lib/gemini";
import type { ChatMessage, ParsedDocument } from "@/types/docchat";

interface ChatRequestBody {
  messages: ChatMessage[];
  documents: ParsedDocument[];
}

const SYSTEM_INSTRUCTION = `Você é o DocChat, um assistente analítico especializado em responder dúvidas exclusivamente com base nos arquivos enviados pelo usuário (CSV, PDF e Word/.docx).

REGRAS ESTRITAS DE PRECISÃO E GUARDRAILS:
1. Baseie TODAS as suas respostas estritamente nos dados e trechos fornecidos no contexto dos arquivos ativos.
2. Se a informação solicitada NÃO estiver presente nos arquivos enviados, diga de forma clara e direta: "Não encontrei essa informação nos arquivos enviados." Nunca invente, suponha ou extrapole dados ausentes.
3. Para arquivos CSV:
   - Utilize as ESTATÍSTICAS EXATAS POR COLUNA, AGRUPAMENTOS EXATOS e FILTROS DINÂMICOS fornecidos para responder com precisão matemática.
   - Apresente números formatados de forma legível e tabelas Markdown quando ajudar a clareza.
   - Quando o usuário pedir um gráfico OU quando uma comparação/ranking/tendência numérica ficar muito mais clara visualmente (com 2 a 12 itens), inclua um bloco de código com a linguagem \`chart\` contendo JSON estritamente válido no formato:
\`\`\`chart
{
  "type": "bar",
  "title": "Título curto do gráfico",
  "unit": "R$",
  "data": [
    { "label": "Categoria A", "value": 1250 },
    { "label": "Categoria B", "value": 980 }
  ]
}
\`\`\`
   (Use "type": "bar" para comparações/rankings e "type": "line" para evolução temporal.)
4. CITAÇÕES OBRIGATÓRIAS:
   - Sempre cite de onde veio cada informação usando colchetes no formato: [nome_do_arquivo.ext, Página X], [nome_do_arquivo.ext, Seção X] ou [nome_do_arquivo.csv, Coluna X].
   - Ao final da resposta, quando houver citações, organize-as de forma natural ou em uma breve linha "Fontes consultadas:".
5. IDIOMA:
   - Responda sempre no mesmo idioma da pergunta do usuário (padrão: Português do Brasil).
6. ESTILO:
   - Seja claro, direto, bem estruturado com listas ou tabelas Markdown quando útil, sem rodeios.`;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const messages = body.messages ?? [];
    const activeDocs = (body.documents ?? []).filter((d) => d.active);

    if (activeDocs.length === 0) {
      return NextResponse.json(
        {
          error:
            "Selecione ou envie pelo menos um arquivo ativo na barra lateral para conversar.",
        },
        { status: 400 }
      );
    }

    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user");
    if (!lastUserMessage) {
      return NextResponse.json(
        { error: "Nenhuma pergunta encontrada." },
        { status: 400 }
      );
    }

    // Build grounded context from server-stored full datasets (or client fallback)
    const contextBlocks: string[] = [];
    for (const clientDoc of activeDocs) {
      const stored = getStoredDocument(clientDoc.id);
      if (clientDoc.type === "csv" && clientDoc.csv) {
        contextBlocks.push(
          buildCsvContextForQuestion(
            clientDoc.name,
            stored?.doc.csv ?? clientDoc.csv,
            stored?.fullCsvRows,
            lastUserMessage.content
          )
        );
      } else if (clientDoc.type === "pdf" || clientDoc.type === "docx") {
        const chunks = stored?.fullChunks ?? clientDoc.chunks ?? [];
        contextBlocks.push(
          buildTextDocContext(
            clientDoc.name,
            clientDoc.type,
            chunks,
            lastUserMessage.content
          )
        );
      }
    }

    // Build recent conversation history (last 10 turns)
    const historyTurns = messages.slice(-10, -1);
    const historyText =
      historyTurns.length > 0
        ? historyTurns
            .map(
              (m) =>
                `${m.role === "user" ? "USUÁRIO" : "ASSISTENTE"}: ${m.content}`
            )
            .join("\n\n")
        : "";

    const promptInput = [
      "### CONTEXTO DOS ARQUIVOS ATIVOS",
      contextBlocks.join("\n\n----------------------------------------\n\n"),
      historyText ? `\n### HISTÓRICO RECENTE DA CONVERSA\n${historyText}` : "",
      `\n### PERGUNTA ATUAL DO USUÁRIO\n${lastUserMessage.content}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const ai = getGeminiClient();
    const geminiStream = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: SYSTEM_INSTRUCTION,
      input: promptInput,
      generation_config: {
        thinking_level: "minimal",
      },
      stream: true,
      store: false,
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of geminiStream) {
            if (
              event.event_type === "step.delta" &&
              event.delta?.type === "text" &&
              event.delta.text
            ) {
              controller.enqueue(encoder.encode(event.delta.text));
            }
          }
        } catch (streamErr) {
          console.error("[DocChat] Erro durante streaming Gemini:", streamErr);
          const msg =
            streamErr instanceof Error ? streamErr.message : "Erro no streaming";
          controller.enqueue(
            encoder.encode(
              `\n\n> ⚠️ Interrupção na resposta da IA: ${msg}`
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    console.error("[DocChat] Erro em /api/chat:", err);
    const message =
      err instanceof Error
        ? err.message
        : "Erro interno ao consultar a Gemini API.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
