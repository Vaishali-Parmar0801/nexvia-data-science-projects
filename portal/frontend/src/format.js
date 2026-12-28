// One place for how numbers look
const number = (digits) => new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const count = (x, digits = 0) => (x == null ? "–" : number(digits).format(x));
export const money = (x, digits = 0) => (x == null ? "–" : `${x < 0 ? "-" : ""}$${number(digits).format(Math.abs(x))}`);
export const percent = (x, digits = 1) => (x == null ? "–" : `${number(digits).format(x)}%`);
export const day = (text) =>
  new Date(`${text}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const longDay = (text) =>
  new Date(`${text}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
