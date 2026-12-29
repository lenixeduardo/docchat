import { GoogleGenAI } from "@google/genai";
import type { CsvData, DocType } from "@/types/docchat";

export const GEMINI_MODEL = "gemini-helium";

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "A variável de ambiente GEMINI_API_KEY não está configurada no servidor."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export interface SummaryAndQuestions {
  summary: string;
  suggestedQuestions: string[];
}

/**
 * Generates an instant, data-grounded summary and 4 tailored Portuguese starter questions
 * without blocking the upload request on an LLM round-trip.
 */
export function buildInstantSummaryAndQuestions(
  docName: string,
  docType: DocType,
  opts: {
    csv?: CsvData;
    pageCount?: number;
    paragraphCount?: number;
    wordCount?: number;
  }
): SummaryAndQuestions {
  if (docType === "csv" && opts.csv) {
    const { csv } = opts;
    const numericCols = csv.columns.filter((c) => c.type === "number");
    const catCols = csv.columns.filter(
      (c) => c.type === "string" && c.uniqueCount >= 2
    );

    const colPreview = csv.headers.slice(0, 5).join(", ");
    const extraCols =
      csv.headers.length > 5 ? ` e mais ${csv.headers.length - 5}` : "";

    const primaryNum = numericCols[0];
    const primaryCat = catCols[0];

    const summary = primaryNum
      ? `Planilha "${docName}" com ${csv.rowCount} linhas e ${csv.columnCount} colunas (${colPreview}${extraCols}). A coluna numérica "${primaryNum.name}" soma ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(primaryNum.sum ?? 0)} (média ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(primaryNum.mean ?? 0)}).`
      : `Planilha "${docName}" com ${csv.rowCount} linhas e ${csv.columnCount} colunas (${colPreview}${extraCols}), pronta para filtros, resumos e consultas.`;

    const suggestedQuestions: string[] = [];
    if (primaryCat && primaryNum) {
      suggestedQuestions.push(
        `Qual ${primaryCat.name} tem o maior total de ${primaryNum.name}? Gere um gráfico de barras.`
      );
      suggestedQuestions.push(
        `Faça uma tabela comparando soma e média de ${primaryNum.name} por ${primaryCat.name}.`
      );
    }
    if (numericCols.length > 0) {
      suggestedQuestions.push(
        `Quais são os principais insights e estatísticas das colunas numéricas (${numericCols.slice(0, 3).map((c) => c.name).join(", ")})?`
      );
    }
    suggestedQuestions.push(
      "Quais são os 5 maiores registros e existe algum ponto fora da curva?"
    );

    return {
      summary,
      suggestedQuestions: suggestedQuestions.slice(0, 4),
    };
  }

  if (docType === "pdf") {
    return {
      summary: `PDF "${docName}" extraído com sucesso (${opts.pageCount ?? 1} ${opts.pageCount === 1 ? "página" : "páginas"}, ~${opts.wordCount ?? 0} palavras), pronto para perguntas com citação por página.`,
      suggestedQuestions: [
        "Resuma os principais pontos deste PDF.",
        "Quais valores, datas ou prazos importantes aparecem no documento?",
        "Liste os tópicos principais indicando em qual página cada um está.",
        "Há alguma conclusão, regra ou alerta de destaque no texto?",
      ],
    };
  }

  return {
    summary: `Documento Word "${docName}" extraído com sucesso (${opts.paragraphCount ?? 1} parágrafos, ~${opts.wordCount ?? 0} palavras), pronto para consulta com citação por seção.`,
    suggestedQuestions: [
      "Faça um resumo executivo deste documento.",
      "Quais datas, valores ou responsabilidades são mencionados?",
      "Liste os tópicos abordados por seção.",
      "Quais pontos merecem mais atenção neste texto?",
    ],
  };
}
