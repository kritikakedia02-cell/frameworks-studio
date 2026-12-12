/**
 * Creative Studio OS class recipes: daisyUI components plus the Tailwind utilities that make them ours.
 * One place, so every screen's cards, tables and controls look the same and change together.
 */

/** Page column: centred, 1240px wide, 20px between sections. */
export const PAGE = "mx-auto flex max-w-[1240px] flex-col gap-5";

/** Cards: Elevated Graphite on the Deep Black page, 1px Slate edge, no shadow. */
export const CARD = "card overflow-hidden border border-base-300 bg-base-200";
export const CARD_HEAD = "flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3";
export const CARD_TITLE = "text-[15px] font-semibold";
export const CARD_BODY = "p-4";

/** Tables: compact rows, Slate header, hover on clickable rows. */
export const TABLE = "table table-sm";
export const THEAD = "bg-base-300 text-base-content/60";
export const ROW_LINK = "cursor-pointer hover:bg-base-300";

/** Controls. daisyUI sizes them; the small size keeps forms and filters dense. */
export const INPUT = "input input-sm w-full";
export const SELECT = "select select-sm w-full";
export const TEXTAREA = "textarea textarea-sm w-full";
export const FIELD = "flex flex-col gap-1.5";
export const LABEL = "text-xs font-medium text-base-content/60";
export const FIELD_ERROR = "text-xs text-error";

/** A filter row above a list. */
export const TOOLBAR = "flex flex-wrap items-center gap-2.5";

/** Text. */
export const SUB = "text-xs text-base-content/60";
export const QUIET_LINK = "link link-hover text-xs text-base-content/60 hover:text-base-content";
export const EMPTY = "p-4 text-base-content/60";
export const CELL_TITLE = "font-semibold hover:underline";
export const CODE = "font-mono text-[0.92em] tracking-wide";

/** An inline form inside a card (add deliverable, record expense, book a shoot). */
export const INLINE_FORM = "grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3 border-b border-base-300 bg-base-300/60 p-4";
