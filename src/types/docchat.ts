export type DocType = "csv" | "pdf" | "docx";

export interface CsvColumnStat {
  name: string;
  type: "number" | "date" | "boolean" | "string";
  nonNullCount: number;
  nullCount: number;
  uniqueCount: number;
  min?: number;
  max?: number;
  sum?: number;
  mean?: number;
  median?: number;
  topValues?: Array<{ value: string; count: number }>;
}

export interface CsvGroupSummary {
  groupBy: string;
  metric: string;
  rows: Array<{
    key: string;
    count: number;
    sum: number;
    mean: number;
    min: number;
    max: number;
  }>;
}

export interface CsvData {
  headers: string[];
  rowCount: number;
  columnCount: number;
  columns: CsvColumnStat[];
  previewRows: Record<string, string>[];
  groupSummaries: CsvGroupSummary[];
}

export interface DocumentChunk {
  id: string;
  index: number;
  label: string;
  content: string;
}

export interface ParsedDocument {
  id: string;
  name: string;
  type: DocType;
  sizeBytes: number;
  uploadedAt: string;
  active: boolean;
  summary: string;
  suggestedQuestions: string[];
  meta: {
    rowCount?: number;
    columnCount?: number;
    pageCount?: number;
    paragraphCount?: number;
    wordCount?: number;
  };
  csv?: CsvData;
  chunks?: DocumentChunk[];
  textPreview?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ChartPayload {
  type: "bar" | "line";
  title: string;
  xLabel?: string;
  yLabel?: string;
  unit?: string;
  data: Array<{ label: string; value: number }>;
}
