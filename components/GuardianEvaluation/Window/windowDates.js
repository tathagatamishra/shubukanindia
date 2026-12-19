// Evaluation windows are whole calendar days in India Standard Time: the backend
// stores the start day from 00:00 IST and the end day through 23:59:59 IST.
// Show and edit them in IST too, so every admin and guardian sees the same days
// whatever their device's time zone.
const IST_TIME_ZONE = "Asia/Kolkata";

// "20 Dec 2026"
export const formatWindowDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// "yyyy-mm-dd" of the IST day a stored timestamp falls on, for date inputs.
export const toWindowDateInput = (date) =>
  date
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: IST_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(date))
    : "";

// "scheduled" (not started yet), "open", or "closed" (ended or closed early).
export function getWindowStatus(window, now = Date.now()) {
  if (window.closedEarly) return "closed";
  if (now < new Date(window.startDate).getTime()) return "scheduled";
  if (now > new Date(window.endDate).getTime()) return "closed";
  return "open";
}
