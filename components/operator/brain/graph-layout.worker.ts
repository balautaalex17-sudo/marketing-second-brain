import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";

type Node = SimulationNodeDatum & { id: string; degree: number; x: number; y: number };
type Request = {
  version: number;
  nodes: { id: string; degree: number }[];
  links: { source: string; target: string }[];
};
self.onmessage = (event: MessageEvent<Request>) => {
  const { nodes: input, links, version } = event.data;
  // Golden-angle seeds are deterministic; links determine the final arrangement.
  const nodes: Node[] = input.map((n, i) => ({
    ...n,
    x: Math.cos(i * 2.399963) * Math.sqrt(i) * 14,
    y: Math.sin(i * 2.399963) * Math.sqrt(i) * 14,
  }));
  const simulation = forceSimulation(nodes)
    .stop()
    .force(
      "link",
      forceLink<Node, { source: string; target: string }>(links.map((e) => ({ ...e })))
        .id((n) => n.id)
        .distance(45)
        .strength(0.42),
    )
    .force("charge", forceManyBody<Node>().strength(-48).distanceMax(700))
    .force(
      "collision",
      forceCollide<Node>()
        .radius((n) => 3 + Math.sqrt(n.degree) * 1.2)
        .strength(0.7),
    )
    .force("center", forceCenter(0, 0))
    .force("x", forceX(0).strength(0.017))
    .force("y", forceY(0).strength(0.017));
  simulation.tick(input.length > 1000 ? 150 : 260);
  self.postMessage({ version, nodes: nodes.map((n) => ({ id: n.id, x: n.x, y: n.y })) });
};
