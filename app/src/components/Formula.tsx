import { createContext, Fragment, use, useMemo } from "react";
import { parseFormula, type FormulaNode } from "../lib/formula";

/** Вміст SVG-малюнків поточного тесту за їхніми ідентифікаторами. */
export const FiguresContext = createContext<Record<string, string>>({});

function Nodes({ nodes }: { nodes: FormulaNode[] }) {
  return nodes.map((node, i) => <Fragment key={i}><Node node={node} /></Fragment>);
}

function Node({ node }: { node: FormulaNode }) {
  const figures = use(FiguresContext);
  switch (node.type) {
    case "text":
      return node.value;
    case "power":
      return <sup><Nodes nodes={node.body} /></sup>;
    case "index":
      return <sub><Nodes nodes={node.body} /></sub>;
    case "nowrap":
      return <span className="nw"><Nodes nodes={node.body} /></span>;
    case "variable":
      return <i className="vx"><Nodes nodes={node.body} /></i>;
    case "emphasis":
      return <em><Nodes nodes={node.body} /></em>;
    case "cancelled":
      return <s className="cx"><Nodes nodes={node.body} /></s>;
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
    case "vector":
      return (
        <span className="vec">
          <svg role="img" aria-label="вектор">
            <line x1="0" y1="3" x2="100%" y2="3" />
            <svg x="100%" y="3"><path d="M-4 -2.5L0 0L-4 2.5" /></svg>
          </svg>
          <Nodes nodes={node.body} />
        </span>
      );
    case "system":
      return (
        <span className="sys">
          <svg viewBox="0 0 10 100" preserveAspectRatio="none" role="img" aria-label="система">
            <path vectorEffect="non-scaling-stroke" strokeWidth="1.5" d="M9 1C2 1 8 47 1 50C8 53 2 99 9 99" />
          </svg>
          <span><Nodes nodes={node.rows[0]} /></span>
          <span><Nodes nodes={node.rows[1]} /></span>
        </span>
      );
    case "integral":
      return (
        <span className="nw">
          <span className="int">∫</span>
          <span className="lim">
            <span><Nodes nodes={node.to} /></span>
            <span><Nodes nodes={node.from} /></span>
          </span>
        </span>
      );
    case "blank":
      return <span className="qbox">?</span>;
    case "caret":
      return <span className="caret" aria-hidden="true" />;
    case "hole":
      return <span className="hole" />;
    case "star":
      return <span className="star">*</span>;
    case "figure":
      // SVG беремо лише з content/figures цього репозиторію; tests/content.test.ts
      // перевіряє, що в них немає скриптів.
      return <span className="fig" dangerouslySetInnerHTML={{ __html: figures[node.id] ?? "" }} />;
  }
}

export function Formula({ children }: { children: string }) {
  const nodes = useMemo(() => parseFormula(children), [children]);
  return <Nodes nodes={nodes} />;
}
