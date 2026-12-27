type Cell = string | number | null;

/** Excel виконує текст, що починається з = + - @, як формулу. Апостроф це вимикає. */
function escape(cell: Cell): string {
  if (cell === null) return "";
  if (typeof cell === "number") return String(cell);
  const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell;
  return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Крапка з комою та BOM: так файл правильно відкриває український Excel. */
export const toCsv = (rows: Cell[][]) => `\uFEFF${rows.map((row) => row.map(escape).join(";")).join("\r\n")}`;

export function downloadCsv(name: string, rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]+/g, "-")}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
