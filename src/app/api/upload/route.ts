import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { parseCsvBuffer } from "@/lib/csv-engine";
import { parseDocxBuffer, parsePdfBuffer } from "@/lib/doc-parsers";
import { deleteStoredDocument, saveStoredDocument } from "@/lib/document-store";
import { buildInstantSummaryAndQuestions } from "@/lib/gemini";
import type { DocType, ParsedDocument } from "@/types/docchat";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function detectDocType(filename: string): DocType | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  return null;
}

function decodeCsvBytes(buffer: Buffer): string {
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  // If invalid UTF-8 sequences exist (common in Brazilian Excel Latin-1/Windows-1252 CSVs), decode as latin1
  if (utf8.includes("\uFFFD")) {
    return new TextDecoder("iso-8859-1").decode(buffer);
  }
  return utf8;
}

async function processBuffer(
  filename: string,
  buffer: Buffer
): Promise<ParsedDocument> {
  if (buffer.byteLength === 0) {
    throw new Error(`O arquivo "${filename}" está vazio.`);
  }
  if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new Error(`O arquivo "${filename}" excede o limite de 15 MB.`);
  }

  const docType = detectDocType(filename);
  if (!docType) {
    throw new Error(
      `Formato não suportado para "${filename}". Envie arquivos .csv, .pdf ou .docx.`
    );
  }

  const id = crypto.randomUUID();
  const uploadedAt = new Date().toISOString();

  if (docType === "csv") {
    const text = decodeCsvBytes(buffer);
    const { csv, fullRows } = parseCsvBuffer(text);
    const { summary, suggestedQuestions } = buildInstantSummaryAndQuestions(
      filename,
      "csv",
      { csv }
    );

    const doc: ParsedDocument = {
      id,
      name: filename,
      type: "csv",
      sizeBytes: buffer.byteLength,
      uploadedAt,
      active: true,
      summary,
      suggestedQuestions,
      meta: {
        rowCount: csv.rowCount,
        columnCount: csv.columnCount,
      },
      csv,
    };

    saveStoredDocument({ doc, fullCsvRows: fullRows });
    return doc;
  }

  if (docType === "pdf") {
    const { chunks, pageCount, wordCount, textPreview } =
      await parsePdfBuffer(buffer);
    const { summary, suggestedQuestions } = buildInstantSummaryAndQuestions(
      filename,
      "pdf",
      { pageCount, wordCount }
    );

    const doc: ParsedDocument = {
      id,
      name: filename,
      type: "pdf",
      sizeBytes: buffer.byteLength,
      uploadedAt,
      active: true,
      summary,
      suggestedQuestions,
      meta: {
        pageCount,
        wordCount,
      },
      chunks: chunks.slice(0, 40),
      textPreview,
    };

    saveStoredDocument({ doc, fullChunks: chunks });
    return doc;
  }

  // docx
  const { chunks, paragraphCount, wordCount, textPreview } =
    await parseDocxBuffer(buffer);
  const { summary, suggestedQuestions } = buildInstantSummaryAndQuestions(
    filename,
    "docx",
    { paragraphCount, wordCount }
  );

  const doc: ParsedDocument = {
    id,
    name: filename,
    type: "docx",
    sizeBytes: buffer.byteLength,
    uploadedAt,
    active: true,
    summary,
    suggestedQuestions,
    meta: {
      paragraphCount,
      wordCount,
    },
    chunks: chunks.slice(0, 40),
    textPreview,
  };

  saveStoredDocument({ doc, fullChunks: chunks });
  return doc;
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    // JSON upload: supports plain text (`content`) and base64 (`contentBase64`) for CSV, PDF, and DOCX
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        filename?: string;
        content?: string;
        contentBase64?: string;
      };
      const filename = (body.filename ?? "dados.csv").trim();

      let buffer: Buffer;
      if (typeof body.contentBase64 === "string") {
        buffer = Buffer.from(body.contentBase64, "base64");
      } else if (typeof body.content === "string") {
        buffer = Buffer.from(body.content, "utf-8");
      } else {
        return NextResponse.json(
          { error: "Conteúdo do arquivo ausente na requisição." },
          { status: 400 }
        );
      }

      const doc = await processBuffer(filename, buffer);
      return NextResponse.json({ document: doc });
    }

    // Standard multipart/form-data upload
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Nenhum arquivo foi enviado." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const doc = await processBuffer(file.name, buffer);
    return NextResponse.json({ document: doc });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Ocorreu um erro inesperado ao processar o arquivo.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (id) {
    deleteStoredDocument(id);
  }
  return NextResponse.json({ ok: true });
}
