export interface Named {
  first_name: string;
  last_name: string;
}

export const fullName = (p: Named) => `${p.last_name} ${p.first_name}`;

/** Google віддає «Ім'я Прізвище» одним рядком. Учень перевіряє його у формі. */
export function splitName(full: string): Named {
  const [first_name = "", ...rest] = full.trim().split(/\s+/);
  return { first_name, last_name: rest.join(" ") };
}

/** Google не дозволяє входити з браузерів, вбудованих у Telegram, Viber, Instagram тощо. */
export function isInAppBrowser(userAgent: string): boolean {
  if (/FBAN|FBAV|Instagram|Telegram|Viber|TikTok|musical_ly|Line\/|; wv\)/i.test(userAgent)) return true;
  return /iPhone|iPad|iPod/.test(userAgent) && /AppleWebKit/.test(userAgent) && !/Safari\//.test(userAgent);
}
