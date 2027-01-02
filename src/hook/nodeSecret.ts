import { useEffect, useState } from "react";
import { message } from "antd";
import { uid } from "uid";
import { MESSAGE } from "@/electron/constant";

const useSaveNodeSecret = () => {
  const [loading, setLoading] = useState(false);

  const saveNodeSecret = (
    workflowId: number,
    nodeId: string,
    encryptKey: string,
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      const requestId = uid(25);
      setLoading(true);
      window?.electron?.send(MESSAGE.UPSERT_NODE_SECRET, {
        requestId,
        workflowId,
        nodeId,
        encryptKey,
      });

      let unsubscribe: (() => void) | undefined;
      const handler = (_event: any, payload: any) => {
        if (payload?.requestId !== requestId) return;
        unsubscribe?.();
        setLoading(false);
        if (payload?.error) {
          message.error(payload.error);
          reject(new Error(payload.error));
          return;
        }
        resolve();
      };

      unsubscribe = window?.electron?.on(
        MESSAGE.UPSERT_NODE_SECRET_RES,
        handler,
      );
    });
  };

  return { saveNodeSecret, loading };
};

/** Check whether a per-node secret key exists in the database (never returns the plaintext value). */
const useGetNodeSecret = () => {
  const [loading, setLoading] = useState(false);

  const getNodeSecret = (
    workflowId: number,
    nodeId: string,
  ): Promise<boolean> => {
    return new Promise((resolve) => {
      const requestId = uid(25);
      setLoading(true);
      window?.electron?.send(MESSAGE.GET_NODE_SECRET, {
        requestId,
        workflowId,
        nodeId,
      });

      let unsubscribe: (() => void) | undefined;
      const handler = (_event: any, payload: any) => {
        if (payload?.requestId !== requestId) return;
        unsubscribe?.();
        setLoading(false);
        resolve(Boolean(payload?.hasEncryptKey));
      };

      unsubscribe = window?.electron?.on(MESSAGE.GET_NODE_SECRET_RES, handler);
    });
  };

  return { getNodeSecret, loading };
};

type NodeEncryptKeyParams = {
  workflowId: number;
  nodeId: string;
  isModalOpen: boolean;
  config: any;
};

// the encrypt key of one workflow node, used with EncryptCard
const useNodeEncryptKey = (params: NodeEncryptKeyParams) => {
  const { workflowId, nodeId, isModalOpen, config } = params;
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const { saveNodeSecret } = useSaveNodeSecret();
  const { getNodeSecret } = useGetNodeSecret();

  useEffect(() => {
    let isOutdated = false;
    setHasSavedKey(false);

    if (isModalOpen && workflowId && nodeId) {
      getNodeSecret(workflowId, nodeId).then((hasKey) => {
        if (!isOutdated) {
          setHasSavedKey(hasKey);
        }
      });
    }

    return () => {
      isOutdated = true;
    };
  }, [isModalOpen, config, workflowId, nodeId]);

  const saveNodeKey = async (isEncrypt: boolean, encryptKey: string) => {
    if (!workflowId || !nodeId) {
      return;
    }

    if (isEncrypt && encryptKey) {
      await saveNodeSecret(workflowId, nodeId, encryptKey);
    } else if (!isEncrypt && hasSavedKey) {
      // the switch is off, so delete the old key
      await saveNodeSecret(workflowId, nodeId, "");
    }
  };

  return { hasSavedKey, saveNodeKey };
};

export { useNodeEncryptKey };
