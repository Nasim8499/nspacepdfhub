import type { UIMessage } from "ai";

export type StudioFile = { id: string; name: string; size: number; mime: string; dataUrl?: string; storagePath?: string; preview?: string; text?: string; pages?: number; status: "ready" | "processing" | "error"; error?: string };
export type StudioThread = { id: string; name: string; messages: UIMessage[]; fileIds: string[]; updatedAt: string };
export type SkillProfile = { id: string; name: string; instruction: string; enabled: boolean; custom?: boolean };
export type StudioProject = { id: string; name: string; files: StudioFile[]; threads: StudioThread[]; updatedAt: string; saved: boolean };
const coreSkills: SkillProfile[] = [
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

// Visa desk skills: embassy/VFS checklists per country. Guidance only — always verify with the official source.
export const visaDesks: { id: string; country: string; visaType: string; focus: string }[] = [
  { id: "visa-desk-at", country: "Austria", visaType: "Schengen (Type C)", focus: "travel insurance with EUR 30,000 coverage, flight reservation, cover letter and sponsorship format" },
  { id: "visa-desk-rs", country: "Serbia", visaType: "National & tourist", focus: "invitation letter checks, notarised guarantee letter and bank statement criteria" },
  { id: "visa-desk-sg", country: "Singapore", visaType: "Entry & business (Form 14A)", focus: "Letter of Introduction (Form V39A), hotel booking and day-by-day itinerary format" },
  { id: "visa-desk-fj", country: "Fiji", visaType: "Visitor & work permit", focus: "Department of Immigration permit requirements and application form fill-up guide" },
  { id: "visa-desk-md", country: "Moldova", visaType: "Short & long stay", focus: "Bureau of Migration invitation approval and medical fitness cover letter" },
  { id: "visa-desk-by", country: "Belarus", visaType: "Short-term & transit", focus: "Belarusian insurance policy checklist and official petition/voucher templates" },
];

export const visaSkills: SkillProfile[] = visaDesks.map((d) => ({
  id: d.id,
  name: `${d.country} visa desk`,
  instruction: `Act as a ${d.country} ${d.visaType} visa desk. Build a document checklist and review attached files against it, covering ${d.focus}. Cite the page of the attached document for every finding. Never invent requirements or claim an approval: label anything you cannot verify as "requires verification" and name the official authority to confirm with.`,
  enabled: true,
}));

export const builtInSkills: SkillProfile[] = [...coreSkills, ...visaSkills];
