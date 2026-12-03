const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

const dateTimeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const moneyFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatDate(value) {
  return dateFormat.format(new Date(value));
}

export function formatDateTime(value) {
  return dateTimeFormat.format(new Date(value));
}

export function formatMoney(value) {
  return moneyFormat.format(Number(value));
}
