import { Formula } from "../../components/Formula";
import { textMarkup } from "./expression";
import { exact } from "./sequences";

/** Ланцюжок членів прогресії зі стрибками "+3" або "·2" */
export function Jumps({ terms, step, isEndless = true }: { terms: number[]; step: string; isEndless?: boolean }) {
  const hasFractions = terms.some((term) => exact(term).includes("/"));
  const jump = <i><b><Formula>{textMarkup(step)}</Formula></b></i>;
  return (
    <div className={hasFractions ? "jumps tall" : "jumps"}>
      {terms.map((term, i) => (
        <span key={i} className="step">
          {i > 0 && jump}
          <span><Formula>{textMarkup(`$${exact(term)}$`)}</Formula></span>
        </span>
      ))}
      {isEndless && <span className="step">{jump}<span>…</span></span>}
    </div>
  );
}
