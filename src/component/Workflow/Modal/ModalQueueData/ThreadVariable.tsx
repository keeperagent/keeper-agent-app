import { useEffect } from "react";
import { useGetThreadVariable } from "@/hook";
import ListVariable from "./FlowProfileDetail/ListVariable";

type IProps = {
  runId: string | null;
  threadID: string;
};

const ThreadVariable = ({ runId, threadID }: IProps) => {
  const { listVariable, getThreadVariable } = useGetThreadVariable();

  useEffect(() => {
    if (runId) {
      getThreadVariable(runId, threadID);
    }
  }, [runId, threadID]);

  return <ListVariable listVariable={listVariable} />;
};

export default ThreadVariable;
