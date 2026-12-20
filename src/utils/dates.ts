const dhaka = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" });

/** The calendar day in Bangladesh as YYYY-MM-DD, the same day the website shows. */
export const dhakaDay = (date: Date) => dhaka.format(date);
