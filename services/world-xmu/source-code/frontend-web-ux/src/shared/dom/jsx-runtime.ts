// The HUD is created once. The game then owns its controls, input and drawing.
type Child = Node | string | number;
type Props = { children?: Child | Child[] };
type Attribute = string | number | boolean;
const svg = new Set(["svg", "path", "circle"]);
const aliases: Record<string, string> = {
  className: "class",
  strokeWidth: "stroke-width",
  defaultValue: "value",
};

export namespace JSX {
  export type Element = Node;
  export type IntrinsicElements = Record<
    keyof HTMLElementTagNameMap | "svg" | "path" | "circle",
    Props & Record<string, Attribute | Child | Child[]>
  >;
}

export const Fragment = Symbol("fragment");
export function jsx(tag: string | typeof Fragment | (() => Node), { children, ...attrs }: Props) {
  if (typeof tag === "function") return tag();
  const node =
    tag === Fragment
      ? document.createDocumentFragment()
      : svg.has(tag)
        ? document.createElementNS("http://www.w3.org/2000/svg", tag)
        : document.createElement(tag);
  if (node instanceof Element) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      node.setAttribute(aliases[name] ?? name, value === true ? "" : String(value));
    }
  }
  if (children !== undefined) {
    for (const child of Array.isArray(children) ? children : [children])
      node.append(typeof child === "number" ? String(child) : child);
  }
  return node;
}
export { jsx as jsxs };
