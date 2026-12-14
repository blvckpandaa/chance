/** Colour tone of a BI-RADS badge: 4–6 urgent, 0 and 3 need a follow-up, 1–2 fine. */
export const biradsTone = (b: number) => (b >= 4 ? "b-urgent" : [0, 3].includes(b) ? "b-wait" : "b-ok");
