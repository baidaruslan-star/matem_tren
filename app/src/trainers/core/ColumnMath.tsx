import { divide, padPlaces, places, fromScaled, withoutComma } from "./decimals";

const digitsOf = (t: string) => t.replace(",", "");

/** Додавання або віднімання стовпчиком: кома під комою. */
export function SumColumn({ a, sign, b, result }: { a: string; sign: string; b: string; result: string }) {
  const k = Math.max(places(a), places(b), places(result));
  return (
    <span className="col">
      <span className="o">{sign}</span>
      <div>{padPlaces(a, k)}</div>
      <div className="u">{padPlaces(b, k)}</div>
      <div>{padPlaces(result, k)}</div>
    </span>
  );
}

/** Рядок клітинок: цифри text закінчуються за shift клітинок від правого краю. */
function Cells({ text, shift = 0, width, sign = "", underlined = false }: {
  text: string;
  shift?: number;
  width: number;
  sign?: string;
  underlined?: boolean;
}) {
  const digits = digitsOf(text);
  const start = width - shift - digits.length;
  const comma = places(text) ? start + digits.length - places(text) - 1 : -1;
  return (
    <div className="r">
      <s className="op">{sign}</s>
      {Array.from({ length: width }, (_, i) => {
        const digit = digits[i - start];
        const classes = [underlined && digit && "b", i === comma && "c"].filter(Boolean).join(" ");
        return <s className={classes || undefined} key={i}>{digit}</s>;
      })}
    </div>
  );
}

const significant = (t: string) => digitsOf(t).replace(/^0+/, "").length;

/** Множення стовпчиком, як у підручнику: вирівнювання за останньою цифрою. */
export function ProductColumn({ a, b }: { a: string; b: string }) {
  // Зверху — множник із більшою кількістю цифр.
  const [top, bottom] = significant(b) > significant(a) ? [b, a] : [a, b];
  const topValue = withoutComma(top);
  const k = places(a) + places(b);
  const result = padPlaces(fromScaled(topValue * withoutComma(bottom), k), k);
  const partial = [...String(withoutComma(bottom))]
    .reverse()
    .map((digit, shift) => ({ text: String(topValue * Number(digit)), shift, zero: digit === "0" }))
    .filter((p) => !p.zero);
  const partialRows = partial.length > 1 ? partial : [];
  const width = Math.max(
    ...[top, bottom, result].map((t) => digitsOf(t).length),
    ...partialRows.map((p) => p.text.length + p.shift),
  );
  return (
    <span className="mc">
      <Cells text={top} width={width} />
      <div className="u"><Cells text={bottom} width={width} sign="×" /></div>
      {partialRows.map(({ text, shift }, i) => (
        <div className={i === partialRows.length - 1 ? "u" : undefined} key={shift}>
          <Cells text={text} shift={shift} width={width} sign={i === 0 ? "+" : ""} />
        </div>
      ))}
      <Cells text={result} width={width} />
    </span>
  );
}

/** Кроки ділення кутом на натуральне число. */
export function longDivision(dividend: string, divisor: number) {
  const quotientPlaces = places(divide(dividend, String(divisor))!);
  const padded = padPlaces(dividend, Math.max(places(dividend), quotientPlaces));
  const steps: { end: number; part: number; product: number }[] = [];
  let rest = 0;
  let quotient = "";
  [...digitsOf(padded)].forEach((digit, end) => {
    rest = rest * 10 + Number(digit);
    const q = Math.floor(rest / divisor);
    if (q > 0) {
      steps.push({ end, part: rest, product: q * divisor });
      rest -= q * divisor;
    }
    quotient += q;
  });
  const k = places(padded);
  const whole = String(Number(k ? quotient.slice(0, -k) : quotient));
  return { padded, steps, quotient: k ? `${whole},${quotient.slice(-k)}` : whole };
}

export function DivisionCorner({ dividend, divisor }: { dividend: string; divisor: number }) {
  const { padded, steps, quotient } = longDivision(dividend, divisor);
  const width = digitsOf(padded).length;
  const row = (value: number, end: number) => ({ text: String(value), shift: width - 1 - end, width });
  return (
    <span className="ld">
      <span>
        <Cells text={padded} width={width} sign="−" />
        {steps.map(({ end, part, product }, i) => (
          <div key={end}>
            {i > 0 && <Cells {...row(part, end)} sign="−" />}
            <Cells {...row(product, end)} underlined />
          </div>
        ))}
        <Cells {...row(0, steps.at(-1)!.end)} />
      </span>
      <span className="dv">
        <div className="d">{divisor}</div>
        <div className="qq">{quotient}</div>
      </span>
    </span>
  );
}
