import { shubukan_api } from "@/config";

// The admin instructor list has no dojo or photo, so match each instructor
// to the public dojo list by name (the same rule the backend uses).
const HONORIFICS = new Set(["sensei", "shihan", "sifu", "master", "sir", "shri", "sri", "coach", "instructor", "renshi", "kyoshi", "hanshi"]);

export function normalizeName(name = "") {
  return name
    .toLowerCase()
    .replace(/[.,]/g, "")
    .split(/\s+/)
    .filter((w) => w && !HONORIFICS.has(w))
    .join(" ")
    .trim();
}

export async function loadDojoCards() {
  const res = await shubukan_api.get("/dojo");
  const cards = [];
  (res.data.data || []).forEach((dojo) => {
    if (dojo.instructor) cards.push({ name: dojo.instructor, dojoName: dojo.dojoName, photo: dojo.profileImage || "" });
    (dojo.dojoLocation?.mainDojo || []).forEach((d) => {
      if (d.instructor) cards.push({ name: d.instructor, dojoName: d.dojoName || dojo.dojoName, photo: d.profileImage || "" });
    });
  });
  return cards;
}

export function matchDojo(instructorName, cards) {
  const target = normalizeName(instructorName);
  if (!target) return null;
  return (
    cards.find((c) => normalizeName(c.name) === target) ||
    cards.find((c) => {
      const n = normalizeName(c.name);
      return n && (target.includes(n) || n.includes(target));
    }) ||
    null
  );
}
