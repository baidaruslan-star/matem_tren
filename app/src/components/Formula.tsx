import { Fragment, useMemo } from "react";
import { parseFormula, type FormulaNode } from "../lib/formula";

function Nodes({ nodes }: { nodes: FormulaNode[] }) {
  return nodes.map((node, i) => <Fragment key={i}>{renderNode(node)}</Fragment>);
}

function renderNode(node: FormulaNode) {
  switch (node.type) {
    case "text":
      return node.value;
    case "power":
      return <sup>{node.value}</sup>;
    case "bracket":
      return <span className="bp">{node.value}</span>;
    case "fraction":
      return (
        <span className="fr">
          <span><Nodes nodes={node.top} /></span>
          <span><Nodes nodes={node.bottom} /></span>
        </span>
      );
    case "root":
      return (
        <span className="rt">
          <svg viewBox="0 0 10 20" preserveAspectRatio="none" role="img" aria-label="корінь з">
            <path vectorEffect="non-scaling-stroke" strokeWidth="1.3" d="M0 12.5L2.4 11M5.4 20L10 0" />
            <path vectorEffect="non-scaling-stroke" strokeWidth="2.2" d="M2.4 11L5.4 19.6" />
          </svg>
          <span><Nodes nodes={node.body} /></span>
        </span>
      );
  }
}

export function Formula({ children }: { children: string }) {
  const nodes = useMemo(() => parseFormula(children), [children]);
  return <Nodes nodes={nodes} />;
}
