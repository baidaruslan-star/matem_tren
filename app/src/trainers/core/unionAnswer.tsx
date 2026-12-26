import type { Draft } from "./expressionTask";
import { NONE } from "./expressionTask";
import { ALL, intervalMarkup, isAll } from "./interval";
import { ANY, ANY_BUTTON, checkSpecial, NONE_BUTTON } from "./intervalAnswer";
import { checkUnion, readUnion, unite, type Union } from "./intervalUnion";
import { UnionLine } from "./UnionLine";

interface UnionOptions {
  answer: Union;
  anyBrackets?: boolean;
  letter?: string;
}

/** Об'єднання проміжків "(−∞; 2) ∪ {5}"; під полем показуємо відповідь на числовій прямій */
export const unionAnswer = ({ answer, anyBrackets, letter = "x" }: UnionOptions): Draft["answer"] => ({
  type: "text",
  placeholder: "( … ; … ) ∪ …",
  letters: [letter],
  shortcuts: [NONE_BUTTON, ANY_BUTTON],
  toMarkup: intervalMarkup,
  preview(text) {
    const typed = text === ANY ? [ALL] : unite(readUnion(text) ?? []);
    const isReversed = typed.some(({ low, high }) => low && high && low.value > high.value);
    return <UnionLine union={isReversed ? [] : typed} variable={letter} />;
  },
  check: (text) =>
    text === NONE || text === ANY
      ? checkSpecial(text, { isEmpty: !answer.length, isAll: !!answer[0] && isAll(answer[0]) })
      : checkUnion(text, answer, anyBrackets),
});
