// Makes the page text shorter before the model reads it.
// Playwright gives the whole page as text, one line per element:
//   - button "Swap" [ref=e2]
// This keeps what the model needs to choose the next click, shortens long
// lists and hides typed values and secrets. The model can only click elements
// that still have a ref here.
import _ from "lodash";

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "textbox",
  "combobox",
  "searchbox",
  "checkbox",
  "radio",
  "switch",
  "option",
  "menuitem",
  "tab",
  "spinbutton",
  "slider",
]);

const VALUE_ROLES = new Set(["textbox", "searchbox", "combobox", "spinbutton"]);
const DIALOG_ROLES = new Set(["dialog", "alertdialog"]);
const SECRET_NAME =
  /seed|private key|secret|password|mnemonic|recovery phrase/i;
const MAX_LIST_ITEMS = 20;
const MAX_LIST_ITEMS_LONG_PAGE = 5;
const MAX_SNAPSHOT_CHARS = 24000; // about 6000 AI tokens
const HIDDEN_VALUE_TEXT = "[hidden]";

export type SnapshotNode = {
  role: string;
  name: string | null;
  attrs: string[]; // "ref=e4", "cursor=pointer", "disabled", "level=2"
  value: string | null; // text after the colon
  children: SnapshotNode[];
};

type PrunedSnapshot = {
  nodes: SnapshotNode[]; // the whole page, not shortened
  text: string;
  truncated: boolean;
  hasDialog: boolean;
  refs: string[]; // refs the model may act on: only these are accepted by browser_act
  addedRefs: AddedRef[];
  // refs inside the open dialog, not the ones listed behind it
  dialogRefs: string[];
};

export type AddedRef = { ref: string; name: string };

// what a dApp's main button says when the wallet cannot pay
export const NO_FUNDS_WORDS =
  /insufficient|not enough|exceeds (your )?balance|enter an? amount|no balance|add funds|top up/i;

const ADDED_REF_PREFIX = "n";

const getRef = (node: SnapshotNode): string | null => {
  const refAttr = node.attrs.find((attr) => attr.startsWith("ref="));
  return refAttr ? refAttr.slice(4) : null;
};

// every node of the tree in page order
const flattenNodes = (nodes: SnapshotNode[]): SnapshotNode[] =>
  nodes.flatMap((node) => [node, ...flattenNodes(node.children)]);

const toTextNode = (value: string): SnapshotNode => ({
  role: "text",
  name: null,
  attrs: [],
  value,
  children: [],
});

// a ref for every disabled or no-funds button without one, in page order
const addMissingRefs = (nodes: SnapshotNode[]): AddedRef[] =>
  flattenNodes(nodes)
    .filter(
      (node) =>
        node.role === "button" &&
        node.name &&
        !getRef(node) &&
        (node.attrs.includes("disabled") || NO_FUNDS_WORDS.test(node.name)),
    )
    .map((node, index) => {
      const ref = `${ADDED_REF_PREFIX}${index + 1}`;
      node.attrs.push(`ref=${ref}`);
      return { ref, name: node.name || "" };
    });

const LINE_PATTERN = /^(\s*)- (.*)$/;
const NAME_PATTERN = /^"((?:[^"\\]|\\.)*)"\s*/;

// 'button "Swap" [ref=e2]: text' → role, name, attrs, value
const parseItem = (item: string): Omit<SnapshotNode, "children"> => {
  const role = item.match(/^[^\s"[:]+/)?.[0] || item;
  const afterRole = item.slice(role.length).trim();
  const nameMatch = afterRole.match(NAME_PATTERN);
  const afterName = afterRole.slice(nameMatch?.[0].length || 0);
  const attrText = afterName.match(/^(\[[^\]]+\]\s*)*/)?.[0] || "";
  const value = afterName.slice(attrText.length).replace(/^:/, "").trim();

  return {
    role,
    name: nameMatch ? nameMatch[1].replace(/\\"/g, '"') : null,
    attrs: [...attrText.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]),
    value: value.replace(/^"(.*)"$/, "$1") || null,
  };
};

// Playwright quotes the whole line when a name has ": " or " #" in it:
//   - 'button "Slippage: 0.5%" [ref=e3]'
const removeLineQuotes = (line: string): string =>
  line.replace(
    /^(\s*- )'((?:[^']|'')*)'/,
    (_match, start, key) => `${start}${key.replace(/''/g, "'")}`,
  );

// Turns the page text into a tree. The spaces at the start of a line say which
// element it is inside of:
//   - dialog "Select a token":
//     - button "USDC" [ref=e4]     → a child of the dialog
const parseSnapshot = (text: string): SnapshotNode[] => {
  const roots: SnapshotNode[] = [];
  const stack: { indent: number; node: SnapshotNode }[] = [];

  text.split("\n").forEach((line) => {
    const match = removeLineQuotes(line).match(LINE_PATTERN);
    if (!match) {
      return;
    }
    const indent = match[1].length;
    const node: SnapshotNode = { ...parseItem(match[2]), children: [] };
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1].node.children.push(node);
    }
    stack.push({ indent, node });
  });
  return roots;
};

// with a dialog open, buttons behind it the agent may still need: the page's
// disabled buttons (a "Swap" showing "Insufficient SOL")
const MAX_OUTSIDE_DIALOG = 5;

const findOutsideDialog = (
  nodes: SnapshotNode[],
  dialog: SnapshotNode,
  words: string[],
): SnapshotNode[] => {
  const outside = _.difference(flattenNodes(nodes), flattenNodes([dialog]));
  return outside
    .filter(
      (node) =>
        INTERACTIVE_ROLES.has(node.role) &&
        getRef(node) &&
        (node.attrs.includes("disabled") || matchesIntent(node, words)),
    )
    .slice(0, MAX_OUTSIDE_DIALOG)
    .map((node) => ({ ...node, children: [] }));
};

const intentWords = (intent: string): string[] =>
  intent
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3);

const matchesIntent = (node: SnapshotNode, words: string[]): boolean => {
  const name = (node.name || node.value || "").toLowerCase();
  return words.some((word) => name.includes(word));
};

type PruneOptions = { words: string[]; maxItems: number };

// Removes what the model does not need (empty wrappers, refs it cannot click,
// link addresses) and hides typed values and anything near a secret
const pruneNodes = (
  nodes: SnapshotNode[],
  options: PruneOptions,
  isSecretScope: boolean,
): SnapshotNode[] => {
  const result: SnapshotNode[] = [];

  nodes.forEach((node) => {
    if (node.role === "/url") {
      return;
    }
    const isSecret = isSecretScope || SECRET_NAME.test(node.name || "");
    const children = pruneNodes(node.children, options, isSecret);
    // a div the page made clickable (a list row) has no role of its own
    const isClickable = node.attrs.includes("cursor=pointer");
    // nameless wrappers disappear, their children move up
    if (node.role === "generic" && !node.name && !node.value && !isClickable) {
      result.push(...children);
      return;
    }

    const isInteractive = INTERACTIVE_ROLES.has(node.role) || isClickable;
    // refs only where the model can act; no cursor hints
    const attrs = node.attrs.filter((attr) => {
      if (attr.startsWith("cursor=")) {
        return false;
      }
      if (attr.startsWith("ref=")) {
        return isInteractive;
      }
      return true;
    });

    let value = node.value;
    // never show what is typed in inputs, or anything near secrets
    if (value && (VALUE_ROLES.has(node.role) || isSecret)) {
      value = HIDDEN_VALUE_TEXT;
    }

    const keptChildren = [...children];
    if (node.role === "link" && matchesIntent(node, options.words)) {
      const url = node.children.find((child) => child.role === "/url");
      if (url) {
        keptChildren.unshift(url);
      }
    }
    result.push({ ...node, attrs, value, children: keptChildren });
  });

  return shortenLists(result, options);
};

// A list of 200 items becomes the first 20, plus the ones the agent is looking
// for, plus "… 179 more button". A row often has its name in a child, so the
// children are checked too
const shortenLists = (
  nodes: SnapshotNode[],
  options: PruneOptions,
): SnapshotNode[] => {
  const nodesByRole = _.groupBy(nodes, "role");
  const [kept, hidden] = _.partition(
    nodes,
    (node) =>
      nodesByRole[node.role].indexOf(node) < options.maxItems ||
      flattenNodes([node]).some((item) => matchesIntent(item, options.words)),
  );
  const counts = Object.entries(_.countBy(hidden, "role")).map(
    ([role, count]) => toTextNode(`… ${count} more ${role}`),
  );
  return [...kept, ...counts];
};

// The opposite of parseSnapshot: turns the tree back into text for the model,
// one line per element
const toTextLines = (nodes: SnapshotNode[], depth = 0): string[] =>
  nodes.flatMap((node) => {
    const parts = [node.role];
    if (node.name !== null) {
      parts.push(`"${node.name.replace(/"/g, '\\"')}"`);
    }
    node.attrs.forEach((attr) => parts.push(`[${attr}]`));
    let line = `${"  ".repeat(depth)}- ${parts.join(" ")}`;
    if (node.value !== null) {
      line += `: ${node.value}`;
    } else if (node.children.length > 0) {
      line += ":";
    }
    return [line, ...toTextLines(node.children, depth + 1)];
  });

const collectRefs = (nodes: SnapshotNode[]): string[] =>
  _.compact(flattenNodes(nodes).map(getRef));

// The main function: page text from Playwright → short text for the model.
// 1. turn the text into a tree
// 2. with a dialog open, keep only the dialog and a few buttons behind it
// 3. remove what the model does not need and turn the tree back into text
// 4. still too long: shorten the lists more, then cut the text
// intent is what the agent wants to do ("click Swap"): matching items are kept
// when a list is shortened
export const pruneSnapshot = (
  rawText: string,
  intent: string,
): PrunedSnapshot => {
  const words = intentWords(intent);
  const nodes = parseSnapshot(rawText);
  const addedRefs = addMissingRefs(nodes);
  const dialog = _.findLast(flattenNodes(nodes), (node) =>
    DIALOG_ROLES.has(node.role),
  );
  // an open dialog is all that matters, plus the buttons behind it that
  // may still be needed
  const inside = dialog ? [dialog] : nodes;
  const outside = dialog ? findOutsideDialog(nodes, dialog, words) : [];

  const prune = (maxItems: number): SnapshotNode[] => {
    const options = { words, maxItems };
    const pruned = pruneNodes(inside, options, false);
    if (outside.length > 0) {
      pruned.push(
        toTextNode("Behind the dialog:"),
        ...pruneNodes(outside, options, false),
      );
    }
    return pruned;
  };

  let pruned = prune(MAX_LIST_ITEMS);
  let text = toTextLines(pruned).join("\n");
  const truncated = text.length > MAX_SNAPSHOT_CHARS;
  // too long: shorten lists more, then cut
  if (truncated) {
    pruned = prune(MAX_LIST_ITEMS_LONG_PAGE);
    text = toTextLines(pruned).join("\n");
  }
  if (text.length > MAX_SNAPSHOT_CHARS) {
    text = `${text.slice(0, MAX_SNAPSHOT_CHARS)}\n- text: … (snapshot cut)`;
  }

  return {
    nodes,
    text,
    truncated,
    hasDialog: Boolean(dialog),
    // only the ones still in the text after the cut
    refs: collectRefs(pruned).filter((ref) => text.includes(`[ref=${ref}]`)),
    addedRefs,
    dialogRefs: dialog ? collectRefs([dialog]) : [],
  };
};
