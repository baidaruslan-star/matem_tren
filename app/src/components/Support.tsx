import { qrPath } from "../lib/support";

const MARGIN = 4; // світле поле навколо коду, без якого камера може його не розпізнати

/** Добровільна підтримка сайту: QR-код банки, а для телефона звичайне посилання. */
export function Support({ url }: { url: string }) {
  if (!url) return null;
  const { size, path } = qrPath(url);
  const side = size + 2 * MARGIN;
  return (
    <details className="support">
      <summary>Підтримати сайт</summary>
      <p>Усі тести й тренажери безкоштовні. Підтримка добровільна й ні на що не впливає.</p>
      <svg viewBox={`${-MARGIN} ${-MARGIN} ${side} ${side}`} role="img" aria-label="QR-код банки" shapeRendering="crispEdges">
        <rect x={-MARGIN} y={-MARGIN} width={side} height={side} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      <p><a href={url} target="_blank" rel="noopener noreferrer">Відкрити банку</a></p>
    </details>
  );
}
