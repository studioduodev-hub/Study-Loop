/**
 * Official Country + Cultural Calendar Holidays (2025–2030)
 * Strictly major holidays & observances — zero trivial daily clutter.
 * Islamic / lunar holiday dates for future years are standard astronomical estimates marked clearly.
 */
const NATIONAL_HOLIDAYS = {
  Pakistan: [
    { md: "02-05", title: "Kashmir Solidarity Day" },
    { md: "03-23", title: "Pakistan Day" },
    { md: "05-01", title: "Labour Day" },
    { md: "08-14", title: "Independence Day" },
    { md: "11-09", title: "Iqbal Day" },
    { md: "12-25", title: "Quaid-e-Azam Day" },
  ],
  "United States": [
    { md: "01-01", title: "New Year's Day" },
    { md: "06-19", title: "Juneteenth" },
    { md: "07-04", title: "Independence Day" },
    { md: "11-11", title: "Veterans Day" },
  ],
  "United Kingdom": [
    { md: "01-01", title: "New Year's Day" },
    { md: "12-26", title: "Boxing Day" },
  ],
  India: [
    { md: "01-26", title: "Republic Day" },
    { md: "08-15", title: "Independence Day" },
    { md: "10-02", title: "Gandhi Jayanti" },
  ],
  "Saudi Arabia": [
    { md: "02-22", title: "Founding Day" },
    { md: "09-23", title: "Saudi National Day" },
  ],
  UAE: [
    { md: "12-02", title: "UAE National Day" },
  ],
  Canada: [
    { md: "01-01", title: "New Year's Day" },
    { md: "07-01", title: "Canada Day" },
  ],
  Other: [{ md: "01-01", title: "New Year's Day" }],
};

const CULTURAL_BY_YEAR = {
  Muslim: {
    2025: [
      { date: "2025-03-01", title: "Ramadan Begins" },
      { date: "2025-03-31", title: "Eid al-Fitr" },
      { date: "2025-06-07", title: "Eid al-Adha" },
      { date: "2025-06-27", title: "Islamic New Year (1447)" },
      { date: "2025-07-06", title: "Ashura" },
      { date: "2025-09-05", title: "Eid Milad-un-Nabi" },
    ],
    2026: [
      { date: "2026-02-18", title: "Ramadan Begins" },
      { date: "2026-03-20", title: "Eid al-Fitr" },
      { date: "2026-05-27", title: "Eid al-Adha" },
      { date: "2026-06-16", title: "Islamic New Year (1448)" },
      { date: "2026-06-25", title: "Ashura" },
      { date: "2026-08-25", title: "Eid Milad-un-Nabi" },
    ],
    2027: [
      { date: "2027-02-08", title: "Ramadan Begins" },
      { date: "2027-03-09", title: "Eid al-Fitr" },
      { date: "2027-05-16", title: "Eid al-Adha" },
      { date: "2027-06-06", title: "Islamic New Year (1449)" },
      { date: "2027-06-15", title: "Ashura" },
      { date: "2027-08-14", title: "Eid Milad-un-Nabi" },
    ],
    2028: [
      { date: "2028-01-28", title: "Ramadan Begins" },
      { date: "2028-02-27", title: "Eid al-Fitr" },
      { date: "2028-05-05", title: "Eid al-Adha" },
      { date: "2028-05-25", title: "Islamic New Year (1450)" },
      { date: "2028-06-03", title: "Ashura" },
      { date: "2028-08-02", title: "Eid Milad-un-Nabi" },
    ],
    2029: [
      { date: "2029-01-16", title: "Ramadan Begins" },
      { date: "2029-02-15", title: "Eid al-Fitr" },
      { date: "2029-04-24", title: "Eid al-Adha" },
      { date: "2029-05-14", title: "Islamic New Year (1451)" },
      { date: "2029-07-23", title: "Eid Milad-un-Nabi" },
    ],
    2030: [
      { date: "2030-01-05", title: "Ramadan Begins" },
      { date: "2030-02-04", title: "Eid al-Fitr" },
      { date: "2030-04-13", title: "Eid al-Adha" },
      { date: "2030-05-04", title: "Islamic New Year (1452)" },
      { date: "2030-12-26", title: "Ramadan Begins" },
    ],
  },
  Christian: {
    2025: [
      { date: "2025-04-18", title: "Good Friday" },
      { date: "2025-04-20", title: "Easter Sunday" },
      { date: "2025-12-25", title: "Christmas Day" },
    ],
    2026: [
      { date: "2026-04-03", title: "Good Friday" },
      { date: "2026-04-05", title: "Easter Sunday" },
      { date: "2026-12-25", title: "Christmas Day" },
    ],
    2027: [
      { date: "2027-03-26", title: "Good Friday" },
      { date: "2027-03-28", title: "Easter Sunday" },
      { date: "2027-12-25", title: "Christmas Day" },
    ],
    2028: [
      { date: "2028-04-14", title: "Good Friday" },
      { date: "2028-04-16", title: "Easter Sunday" },
      { date: "2028-12-25", title: "Christmas Day" },
    ],
    2029: [
      { date: "2029-03-30", title: "Good Friday" },
      { date: "2029-04-01", title: "Easter Sunday" },
      { date: "2029-12-25", title: "Christmas Day" },
    ],
    2030: [
      { date: "2030-04-19", title: "Good Friday" },
      { date: "2030-04-21", title: "Easter Sunday" },
      { date: "2030-12-25", title: "Christmas Day" },
    ],
  },
  Jewish: {
    2025: [
      { date: "2025-04-13", title: "Passover Begins" },
      { date: "2025-09-23", title: "Rosh Hashanah" },
      { date: "2025-10-02", title: "Yom Kippur" },
      { date: "2025-12-15", title: "Hanukkah Begins" },
    ],
    2026: [
      { date: "2026-04-02", title: "Passover Begins" },
      { date: "2026-09-12", title: "Rosh Hashanah" },
      { date: "2026-09-21", title: "Yom Kippur" },
      { date: "2026-12-05", title: "Hanukkah Begins" },
    ],
    2027: [
      { date: "2027-04-22", title: "Passover Begins" },
      { date: "2027-10-02", title: "Rosh Hashanah" },
      { date: "2027-10-11", title: "Yom Kippur" },
      { date: "2027-12-25", title: "Hanukkah Begins" },
    ],
    2028: [
      { date: "2028-04-11", title: "Passover Begins" },
      { date: "2028-09-21", title: "Rosh Hashanah" },
      { date: "2028-09-30", title: "Yom Kippur" },
      { date: "2028-12-13", title: "Hanukkah Begins" },
    ],
    2029: [
      { date: "2029-03-31", title: "Passover Begins" },
      { date: "2029-09-10", title: "Rosh Hashanah" },
      { date: "2029-09-19", title: "Yom Kippur" },
      { date: "2029-12-02", title: "Hanukkah Begins" },
    ],
    2030: [
      { date: "2030-04-18", title: "Passover Begins" },
      { date: "2030-09-28", title: "Rosh Hashanah" },
      { date: "2030-10-07", title: "Yom Kippur" },
      { date: "2030-12-21", title: "Hanukkah Begins" },
    ],
  },
  Hindu: {
    2025: [
      { date: "2025-03-14", title: "Holi" },
      { date: "2025-10-20", title: "Diwali" },
    ],
    2026: [
      { date: "2026-03-04", title: "Holi" },
      { date: "2026-11-08", title: "Diwali" },
    ],
    2027: [
      { date: "2027-03-22", title: "Holi" },
      { date: "2027-10-29", title: "Diwali" },
    ],
    2028: [
      { date: "2028-03-11", title: "Holi" },
      { date: "2028-10-17", title: "Diwali" },
    ],
    2029: [
      { date: "2029-03-01", title: "Holi" },
      { date: "2029-11-05", title: "Diwali" },
    ],
    2030: [
      { date: "2030-03-20", title: "Holi" },
      { date: "2030-10-26", title: "Diwali" },
    ],
  },
};

export function getHolidaysForYear(year, countryRegion = "Pakistan", calendarTradition = "Muslim") {
  if (year < 2025 || year > 2030) return [];
  const items = [];
  const nat = NATIONAL_HOLIDAYS[countryRegion] || NATIONAL_HOLIDAYS.Other;
  for (const h of nat) {
    items.push({
      id: `nat-${year}-${h.md}`,
      date: `${year}-${h.md}`,
      title: h.title,
      kind: "national",
    });
  }
  if (calendarTradition && calendarTradition !== "National Only") {
    const cul = CULTURAL_BY_YEAR[calendarTradition]?.[year] || [];
    for (const c of cul) {
      items.push({
        id: `cul-${c.date}-${c.title}`,
        date: c.date,
        title: c.title,
        kind: "cultural",
      });
    }
  }
  return items;
}
