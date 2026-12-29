import mammoth from "mammoth";
import { extractText } from "unpdf";
import type { DocumentChunk } from "@/types/docchat";

const CHUNK_SIZE = 1400;
const CHUNK_OVERLAP = 200;

function splitTextIntoChunks(
  text: string,
  labelPrefix: string,
  startIndex: number
): DocumentChunk[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];

  if (cleaned.length <= CHUNK_SIZE) {
    return [
      {
        id: `chunk-${startIndex}`,
        index: startIndex,
        label: labelPrefix,
        content: cleaned,
      },
    ];
  }

  const chunks: DocumentChunk[] = [];
  let cursor = 0;
  let part = 1;
  while (cursor < cleaned.length) {
    let end = Math.min(cursor + CHUNK_SIZE, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = cleaned.lastIndexOf("\n", end);
      const lastSpace = cleaned.lastIndexOf(" ", end);
      if (lastBreak > cursor + CHUNK_SIZE * 0.6) {
        end = lastBreak;
      } else if (lastSpace > cursor + CHUNK_SIZE * 0.6) {
        end = lastSpace;
      }
    }
    const slice = cleaned.slice(cursor, end).trim();
    if (slice) {
      chunks.push({
        id: `chunk-${startIndex + chunks.length}`,
        index: startIndex + chunks.length,
        label: `${labelPrefix} (trecho ${part})`,
        content: slice,
      });
      part++;
    }
    if (end >= cleaned.length) break;
    cursor = Math.max(end - CHUNK_OVERLAP, cursor + 1);
  }

  return chunks;
}

export async function parsePdfBuffer(buffer: Buffer): Promise<{
  chunks: DocumentChunk[];
  pageCount: number;
  wordCount: number;
  textPreview: string;
}> {
  const uint8 = new Uint8Array(buffer);
  const result = await extractText(uint8, { mergePages: false });
  const pages = Array.isArray(result.text) ? result.text : [String(result.text ?? "")];
  const pageCount = result.totalPages || pages.length;

  const chunks: DocumentChunk[] = [];
  const nonEmptyPages: string[] = [];

  for (let i = 0; i < pages.length; i++) {
    const pageText = (pages[i] ?? "").trim();
    if (!pageText) continue;
    nonEmptyPages.push(`--- Página ${i + 1} ---\n${pageText}`);
    const pageChunks = splitTextIntoChunks(
      pageText,
      `Página ${i + 1}`,
      chunks.length
    );
    chunks.push(...pageChunks);
  }

  if (chunks.length === 0) {
    throw new Error(
      "Não foi possível extrair texto deste PDF. Ele pode estar vazio ou conter apenas imagens escaneadas."
    );
  }

  const fullText = nonEmptyPages.join("\n\n");
  const wordCount = fullText.split(/\s+/).filter(Boolean).length;
  const textPreview = fullText.slice(0, 12000);

  return { chunks, pageCount, wordCount, textPreview };
}

export async function parseDocxBuffer(buffer: Buffer): Promise<{
  chunks: DocumentChunk[];
  paragraphCount: number;
  wordCount: number;
  textPreview: string;
}> {
  const result = await mammoth.extractRawText({ buffer });
  const rawText = (result.value ?? "").replace(/\r\n/g, "\n").trim();

  if (!rawText) {
    throw new Error("O arquivo Word (.docx) não contém texto legível.");
  }

  const paragraphs = rawText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Group paragraphs into logical sections of ~1400 chars
  const chunks: DocumentChunk[] = [];
  let currentText = "";
  let sectionStart = 1;
  let sectionIndex = 1;

  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i];
    if (
      currentText.length > 0 &&
      currentText.length + para.length + 2 > CHUNK_SIZE
    ) {
      chunks.push({
        id: `chunk-${chunks.length}`,
        index: chunks.length,
        label: `Seção ${sectionIndex} (parágrafos ${sectionStart}–${i})`,
        content: currentText.trim(),
      });
      sectionIndex++;
      sectionStart = i + 1;
      currentText = para;
    } else {
      currentText = currentText ? `${currentText}\n\n${para}` : para;
    }
  }

  if (currentText.trim()) {
    chunks.push({
      id: `chunk-${chunks.length}`,
      index: chunks.length,
      label: `Seção ${sectionIndex} (parágrafos ${sectionStart}–${paragraphs.length})`,
      content: currentText.trim(),
    });
  }

  const wordCount = rawText.split(/\s+/).filter(Boolean).length;
  const textPreview = rawText.slice(0, 12000);

  return {
    chunks,
    paragraphCount: paragraphs.length,
    wordCount,
    textPreview,
  };
}

/**
 * Retrieves the most relevant chunks for a user question using lexical TF scoring.
 * If the document is compact (<= 14 chunks), includes all chunks to avoid missing context.
 */
export function buildTextDocContext(
  docName: string,
  docType: "pdf" | "docx",
  chunks: DocumentChunk[],
  question: string
): string {
  const lines: string[] = [];
  lines.push(`=== ARQUIVO ${docType.toUpperCase()}: ${docName} ===`);

  if (chunks.length <= 14) {
    lines.push(`Total de trechos: ${chunks.length} (documento completo incluído)`);
    lines.push("");
    for (const ch of chunks) {
      lines.push(`[Fonte: ${docName} | ${ch.label}]`);
      lines.push(ch.content);
      lines.push("");
    }
    return lines.join("\n");
  }

  // Score chunks by keyword overlap with question
  const terms = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scored = chunks.map((ch) => {
    const normalized = ch.content
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    let score = 0;
    for (const t of terms) {
      if (normalized.includes(t)) {
        score += 2;
        const occurrences = normalized.split(t).length - 1;
        score += Math.min(occurrences, 5) * 0.5;
      }
    }
    // Slight boost for first 2 chunks (title/intro/summary)
    if (ch.index < 2) score += 0.5;
    return { ch, score };
  });

  const topChunks = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .sort((a, b) => a.ch.index - b.ch.index)
    .map((s) => s.ch);

  lines.push(
    `Exibindo os ${topChunks.length} trechos mais relevantes de ${chunks.length} trechos totais:`
  );
  lines.push("");

  for (const ch of topChunks) {
    lines.push(`[Fonte: ${docName} | ${ch.label}]`);
    lines.push(ch.content);
    lines.push("");
  }

  return lines.join("\n");
}
