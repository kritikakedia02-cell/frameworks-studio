/**
 * Creative Studio OS class recipes: daisyUI components plus the Tailwind utilities that make them ours.
 * One place, so every screen's cards, tables and controls look the same and change together.
 */

/** Page column: centred, 1320px wide, 32px between sections so each block has room. */
export const PAGE = "mx-auto flex max-w-[1320px] flex-col gap-8";

/**
 * Cards: Elevated Graphite lifted off the Deep Black page. A faint top-down gradient, a hairline highlight
 * on the top edge and a soft drop shadow give depth; the header sits on the card with no dividing rule.
 */
export const CARD =
  "card overflow-hidden border border-white/[0.06] bg-linear-to-b from-base-200 to-[#151719] shadow-[inset_0_1px_0_rgb(255_255_255/0.05),0_1px_2px_rgb(0_0_0/0.4),0_12px_32px_-16px_rgb(0_0_0/0.7)]";
export const CARD_HEAD = "flex flex-wrap items-center justify-between gap-3 px-6 pb-3 pt-5";
export const CARD_TITLE = "text-base font-medium tracking-tight";
export const CARD_BODY = "px-6 pb-6 pt-2";

/** Tables: compact rows, a faint header band, hover on clickable rows. */
export const TABLE = "table table-sm";
export const THEAD = "bg-white/[0.025] text-base-content/50";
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
