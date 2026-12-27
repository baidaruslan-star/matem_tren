/** Зірки за тему, від 0 до 3 */
export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" role="img" aria-label={`Зірок: ${count} з 3`}>
      {[1, 2, 3].map((n) => <i key={n} className={n <= count ? "on" : undefined}>★</i>)}
    </span>
  );
}
