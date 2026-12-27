/** Старі тренажери 6 класу зберігали історію у вигляді HTML. Переводимо її в розмітку lib/formula.ts. */
export function legacyHtmlToMarkup(html: string): string {
  return html
    .replace(/<span class="fr"><b>(.*?)<\/b><i><\/i><b>(.*?)<\/b><\/span>/g, "{$1/$2}")
    .replace(/<span class="vx">(.*?)<\/span>/g, "$$$1$$")
    .replace(/<span class="qbox">.*?<\/span>/g, "[?]")
    .replace(/<sup>(.*?)<\/sup>/g, "^{$1}")
    .replace(/<[^>]*>/g, "")
    .replaceAll("&nbsp;", "\u00a0")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replaceAll("&amp;", "&");
}
