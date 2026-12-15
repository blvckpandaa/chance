import i18n from "./i18n";

const isUz = () => i18n.language === "uz";
const locale = () => (isUz() ? "uz-Latn-UZ" : "ru-RU");

/** Browsers ship little or no Uzbek calendar data ("2026 M12 14"), so names are spelled out here. */
const UZ_MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];
const UZ_MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const UZ_WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const UZ_WEEKDAYS_SHORT = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];

/** Date-only strings ("2026-11-20") are calendar days, not UTC midnights. */
export function toDate(d: string | Date): Date {
  if (d instanceof Date) return d;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(d);
}

// These defaults must use the same calendar day as Django, even outside Uzbekistan.
const tashkent = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit",
});
export const clinicDate = (daysFromToday = 0) => tashkent.format(Date.now() + daysFromToday * 86400000);

const pad = (n: number) => String(n).padStart(2, "0");

export const fmtDate = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS[x.getMonth()]}, ${x.getFullYear()}`;
  return x.toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
};

export const fmtMonthDay = (d: string | Date) => {
  const x = toDate(d);
  return isUz() ? `${x.getDate()}-${UZ_MONTHS[x.getMonth()]}`
    : x.toLocaleDateString(locale(), { day: "numeric", month: "long" });
};

export const fmtShort = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS_SHORT[x.getMonth()]}`;
  return x.toLocaleDateString(locale(), { day: "numeric", month: "short" });
};

export const fmtNumeric = (d: string | Date | null) => {
  if (!d) return "—";
  const x = toDate(d);
  return `${pad(x.getDate())}.${pad(x.getMonth() + 1)}.${x.getFullYear()}`;
};

export const fmtTime = (d: string | Date) => {
  const x = toDate(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
};

export const fmtWeekday = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return UZ_WEEKDAYS_SHORT[x.getDay()];
  return x.toLocaleDateString(locale(), { weekday: "short" });
};

export const fmtDayHeading = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS[x.getMonth()]}, ${UZ_WEEKDAYS[x.getDay()]}`;
  return x.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
};

export const fmtDateTime = (d: string | Date) => `${fmtDate(d)}, ${fmtTime(d)}`;

/** Local calendar key, used to group slots by day. */
export const dayKey = (d: string | Date) => {
  const x = toDate(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export const fmtMonth = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return UZ_MONTHS_SHORT[x.getMonth()];
  return x.toLocaleDateString(locale(), { month: "short" });
};

/** A percentage the way people write it here: "1,9%", "13,7%" (one decimal at most, comma). */
export const fmtPct = (n: number | null | undefined) =>
  n === null || n === undefined
    ? "—"
    : `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(n)}%`;

/** Compare the same one-decimal percentages the patient can see. */
export function riskRatio(value: number | null, average: number | null): { key: "same" | "higher" | "lower" | "below" | "above"; x: string } | null {
  if (value === null || average === null) return null;
  const own = Math.round(value * 10);
  const reference = Math.round(average * 10);
  if (own === reference) return { key: "same", x: "" };
  const lower = own < reference;
  const smaller = Math.min(own, reference);
  const ratio = smaller && Math.round(10 * Math.max(own, reference) / smaller) / 10;
  // Very small differences and zero denominators need words, not "1 times" or infinity.
  if (ratio <= 1) return { key: lower ? "below" : "above", x: "" };
  return { key: lower ? "lower" : "higher", x: new Intl.NumberFormat(locale()).format(ratio) };
}

/** A display date without the trailing year abbreviation ("11 декабря 2027", "11-dekabr 2027"). */
export const fmtBig = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS[x.getMonth()]} ${x.getFullYear()}`;
  return `${x.toLocaleDateString(locale(), { day: "numeric", month: "long" })} ${x.getFullYear()}`;
};
