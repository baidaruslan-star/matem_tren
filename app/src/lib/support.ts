import qrcode from "qrcode-generator";

/** Посилання на банку monobank: https://send.monobank.ua/jar/… Якщо порожнє, блоку підтримки на сайті немає. */
export const SUPPORT_URL: string = "https://send.monobank.ua/jar/2WH7ZAsECp";

/** Розмір QR-коду в клітинках і контур темних клітинок для <path>. */
export function qrPath(text: string): { size: number; path: string } {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { size, path };
}
