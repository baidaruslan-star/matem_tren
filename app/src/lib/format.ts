const pad = (n: number) => String(n).padStart(2, "0");

export const formatClock = (seconds: number) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

export const formatDateTime = (d: Date) =>
  `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ` +
  `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** 45 → "45 хв", 75 → "1 год 15 хв" */
export const formatMinutes = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)} год`, minutes % 60 > 0 && `${minutes % 60} хв`].filter(Boolean).join(" ");
