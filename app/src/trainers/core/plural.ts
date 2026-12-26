export type Forms = readonly [one: string, few: string, many: string];

/** Число з іменником у правильній формі: 21 сторінка, 22 сторінки, 25 сторінок. */
export function plural(count: string | number, [one, few, many]: Forms): string {
  const n = Number(count);
  const [last, lastTwo] = [n % 10, n % 100];
  const isTeen = lastTwo >= 11 && lastTwo <= 14;
  const form = isTeen ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
  return `${count} ${form}`;
}
