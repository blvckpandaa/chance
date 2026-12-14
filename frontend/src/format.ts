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

const pad = (n: number) => String(n).padStart(2, "0");

export const fmtDate = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS[x.getMonth()]}, ${x.getFullYear()}`;
  return x.toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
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

/** A display date without the trailing year abbreviation ("11 декабря 2027", "11-dekabr 2027"). */
export const fmtBig = (d: string | Date) => {
  const x = toDate(d);
  if (isUz()) return `${x.getDate()}-${UZ_MONTHS[x.getMonth()]} ${x.getFullYear()}`;
  return `${x.toLocaleDateString(locale(), { day: "numeric", month: "long" })} ${x.getFullYear()}`;
};
