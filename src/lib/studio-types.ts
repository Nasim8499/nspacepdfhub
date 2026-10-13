import type { UIMessage } from "ai";

export type StudioFile = { id: string; name: string; size: number; mime: string; dataUrl?: string; storagePath?: string; preview?: string; text?: string; pages?: number; status: "ready" | "processing" | "error"; error?: string };
export type StudioThread = { id: string; name: string; messages: UIMessage[]; fileIds: string[]; updatedAt: string };
export type SkillProfile = { id: string; name: string; instruction: string; enabled: boolean; custom?: boolean };
export type StudioProject = { id: string; name: string; files: StudioFile[]; threads: StudioThread[]; updatedAt: string; saved: boolean };
export const builtInSkills: SkillProfile[] = [
  { id: "cloner", name: "Super Cloner", instruction: "Rebuild the attached document element by element: list every section, text block (verbatim), table, logo/image placeholder, colors (hex), fonts, sizes, margins and positions per page, then output a complete editable HTML/CSS reconstruction in a fenced block. Mark anything uncertain. Only clone documents the user is authorized to use; never reproduce official seals or signatures as genuine.", enabled: true },
  { id: "layout", name: "PDF Layout Analysis", instruction: "Analyze visual hierarchy, dimensions, typography, colors and spacing. Cite page numbers and flag uncertainties.", enabled: true },
  { id: "ocr", name: "OCR & Data Extraction", instruction: "Transcribe visible text and extract fields. Label uncertain or unreadable values instead of guessing.", enabled: false },
  { id: "forms", name: "Form Filling", instruction: "Map user-provided data to form fields. Leave unknown fields as editable placeholders.", enabled: false },
  { id: "recreate", name: "Document Recreation", instruction: "Produce a precise reconstruction brief with sections, typography, dimensions and editable content. Do not claim perfect cloning.", enabled: false },
  { id: "visa", name: "Visa Document Review", instruction: "Review consistency and completeness against requirements the user provides. Never invent government requirements or claim official approval.", enabled: false },
  { id: "translate", name: "Translation", instruction: "Translate faithfully, preserving names, numerical values and structure. Ask for target language if missing.", enabled: false },
  { id: "tables", name: "Table Extraction", instruction: "Extract tables as readable Markdown tables and JSON blocks. Flag missing or ambiguous cells.", enabled: false },
  { id: "image", name: "Image Understanding", instruction: "Explain visible content and document structure. Distinguish observation from inference.", enabled: false },
  { id: "accessibility", name: "Accessibility Review", instruction: "Review legibility, reading order, contrast and structure with concrete recommendations.", enabled: false },
];
export const makeProject = (): StudioProject => ({ id: crypto.randomUUID(), name: "Untitled project", files: [], threads: [], updatedAt: new Date().toISOString(), saved: false });