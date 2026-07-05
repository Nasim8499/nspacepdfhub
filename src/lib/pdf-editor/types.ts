export type AnnotationBase = {
  id: string;
  /** normalized rect in un-rotated page space, 0-1 of page width/height. Origin top-left. */
  x: number;
  y: number;
  w: number;
  h: number;
};

export type TextAnnotation = AnnotationBase & {
  type: "text";
  text: string;
  fontSize: number; // in PDF points
  color: string; // hex #rrggbb
  bg?: string | null; // hex #rrggbb or null
};

export type RectAnnotation = AnnotationBase & {
  type: "rect";
  fill: string; // hex or "transparent"
  stroke: string; // hex or "transparent"
  strokeWidth: number; // in PDF points
};

export type WhiteoutAnnotation = AnnotationBase & {
  type: "whiteout";
  color: string; // hex, default white
};

export type Annotation = TextAnnotation | RectAnnotation | WhiteoutAnnotation;

export type PageState = {
  /** original 0-based index in uploaded PDF */
  originalIndex: number;
  /** clockwise degrees, multiples of 90 */
  rotation: 0 | 90 | 180 | 270;
  annotations: Annotation[];
  /** PDF page size in points (from viewport at scale=1, rotation=0) */
  width: number;
  height: number;
};

export type Tool =
  | "select"
  | "text"
  | "rect"
  | "whiteout"
  | "edit-text";
