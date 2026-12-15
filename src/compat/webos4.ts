// Built-ins that webOS TV 4.x (Chromium 53, LG's 2018 and 2019 TVs) lacks beyond what compat/tizen5.ts fills in for
// Chromium 63. Imported by main.webos.ts after tizen5.ts. Syntax is lowered by esbuild (target chrome53).
import "core-js/actual/object/entries";
import "core-js/actual/object/values";
import "core-js/actual/string/pad-start";
import "core-js/actual/string/pad-end";
import "core-js/actual/promise/finally";

type Mutable = { prototype: Record<string, unknown> };
const scope = window as unknown as { Element: Mutable; CharacterData: Mutable; DocumentType: Mutable; Document: Mutable; DocumentFragment: Mutable };

// ParentNode.append/prepend and ChildNode.before/after/replaceWith arrived in Chromium 54.
function toNode(value: Node | string): Node {
    return typeof value === "string" ? document.createTextNode(value) : value;
}
function fragmentOf(nodes: (Node | string)[]): DocumentFragment {
    const fragment = document.createDocumentFragment();
    for (const node of nodes) fragment.appendChild(toNode(node));
    return fragment;
}
for (const type of [scope.Element, scope.Document, scope.DocumentFragment]) {
    const proto = type.prototype;
    if (typeof proto.append !== "function") {
        proto.append = function (this: ParentNode & Node, ...nodes: (Node | string)[]) { this.appendChild(fragmentOf(nodes)); };
    }
    if (typeof proto.prepend !== "function") {
        proto.prepend = function (this: ParentNode & Node, ...nodes: (Node | string)[]) { this.insertBefore(fragmentOf(nodes), this.firstChild); };
    }
}
for (const type of [scope.Element, scope.CharacterData, scope.DocumentType]) {
    const proto = type.prototype;
    if (typeof proto.before !== "function") {
        proto.before = function (this: ChildNode, ...nodes: (Node | string)[]) { this.parentNode?.insertBefore(fragmentOf(nodes), this); };
    }
    if (typeof proto.after !== "function") {
        proto.after = function (this: ChildNode, ...nodes: (Node | string)[]) { this.parentNode?.insertBefore(fragmentOf(nodes), this.nextSibling); };
    }
    if (typeof proto.replaceWith !== "function") {
        proto.replaceWith = function (this: ChildNode, ...nodes: (Node | string)[]) { this.parentNode?.replaceChild(fragmentOf(nodes), this); };
    }
}
