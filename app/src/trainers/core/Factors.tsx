import { Fragment } from "react";
import { groupDigits, primeFactors } from "./numbers";

function Column({ n }: { n: number }) {
  let rest = n;
  const rows = primeFactors(n).map((p) => {
    const row = { rest, p };
    rest /= p;
    return row;
  });
  return (
    <span>
      {rows.map(({ rest, p }) => <Fragment key={rest}><span>{groupDigits(rest)}</span><span>{p}</span></Fragment>)}
      <span>1</span>
      <span />
    </span>
  );
}

/** Розклад чисел на прості множники стовпчиками. */
export function FactorColumns({ numbers }: { numbers: number[] }) {
  return <div className="factors">{numbers.map((n, i) => <Column n={n} key={i} />)}</div>;
}
