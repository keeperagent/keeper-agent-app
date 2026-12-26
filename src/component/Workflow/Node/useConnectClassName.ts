import { useStore } from "@xyflow/react";
import { getConnectError } from "../util";

const useConnectClassName = (nodeId: string): string =>
  useStore((state) => {
    const { isValid, fromNode, fromHandle, toNode } = state.connection;
    if (!isValid || !fromNode || toNode?.id !== nodeId) {
      return "";
    }

    const connectError = getConnectError(state.edges, state.nodes, {
      source: fromNode.id,
      sourceHandle: fromHandle?.id || null,
      target: nodeId,
      targetHandle: null,
    });
    return connectError ? "connect-refused" : "connect-allowed";
  });

export default useConnectClassName;
