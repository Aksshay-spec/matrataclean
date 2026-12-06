// src/lib/affidavitLayout.ts
//
// Single source of truth for the affidavit's "starting position" layout
// options — used by the View/Download dropdowns on the Document Requests
// pages (src/pages/center/DocumentRequests.tsx and
// src/pages/AdminDocumentRequests.tsx) and by the on-screen preview
// (src/components/center/DonorDocumentPreview.tsx) so they always agree
// on the same three choices.
//
// IMPORTANT — the actual downloaded PDF is generated on the server by
// server/modules/requestDocument/utils/generateDonorAffidavitPdf.ts.
// Server code can't import from src/, so that file keeps its own copy of
// the same ratio, in a constant named AFFIDAVIT_FORTY_PERCENT_RATIO. If
// you ever change the "40%" value, change it in BOTH places:
//   1. AFFIDAVIT_FORTY_PERCENT_RATIO below (frontend preview + dropdown
//      label)
//   2. AFFIDAVIT_FORTY_PERCENT_RATIO in generateDonorAffidavitPdf.ts
//      (actual PDF output)

export type AffidavitLayout = "full" | "half" | "forty";

// ─── The ONE place to edit the "40%" starting point on the frontend.
// Everything else below derives from this single number. ──────────────────
export const AFFIDAVIT_FORTY_PERCENT_RATIO = 0.4;

// How far down the first page (as a fraction of the page's height) the
// affidavit's text starts. Only the first page is affected — if the
// affidavit runs onto further pages, those always start at the normal
// top of the page regardless of this setting.
export const AFFIDAVIT_LAYOUT_START_RATIO: Record<AffidavitLayout, number> = {
  full: 0,
  half: 0.5,
  forty: AFFIDAVIT_FORTY_PERCENT_RATIO,
};

// Options rendered in the View/Download dropdowns, in display order. The
// "40% Half" label is generated from AFFIDAVIT_FORTY_PERCENT_RATIO above,
// so it never needs to be updated by hand.
export const AFFIDAVIT_LAYOUT_OPTIONS: {
  value: AffidavitLayout;
  label: string;
}[] = [
  { value: "full", label: "Full" },
  { value: "half", label: "Half" },
  {
    value: "forty",
    label: `${Math.round(AFFIDAVIT_FORTY_PERCENT_RATIO * 100)}% Half`,
  },
];

export const DEFAULT_AFFIDAVIT_LAYOUT: AffidavitLayout = "full";