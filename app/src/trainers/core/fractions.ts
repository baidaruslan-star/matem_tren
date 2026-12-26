/** Мішане число w n/d; для звичайного дробу w = 0. */
export interface Mixed {
  w: number;
  n: number;
  d: number;
}

export const numerator = ({ w, n, d }: Mixed) => w * d + n;
export const compareMixed = (a: Mixed, b: Mixed) => Math.sign(numerator(a) * b.d - numerator(b) * a.d);

/** Простий запис: "2 3/5", "7/4" або "2". */
export const plainMixed = ({ w, n, d }: Mixed) => (w && n ? `${w} ${n}/${d}` : w ? `${w}` : `${n}/${d}`);

/** "2 3/5" і "7/4" у звичайному тексті → дроби в стовпчик. */
export const fractionsToMarkup = (text: string) =>
  text.replace(/(\d+) (\d+)\/(\d+)|(\d+|\?)\/(\d+)/g, (_, w, n, d, top, bottom) =>
    top === undefined ? `${w}{${n}/${d}}` : `{${top}/${bottom}}`,
  );
