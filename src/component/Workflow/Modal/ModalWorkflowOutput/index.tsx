import { useEffect } from "react";
import { Modal } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSetModalWorkflowOutputOpen } from "@/redux/workflowRunner";
import { ICampaign, IWorkflow } from "@/electron/type";
import { useTranslation, useGetWorkflowOutput } from "@/hook";
import WorkflowOutputs from "./WorkflowOutputs";

type IProps = {
  isModalWorkflowOutputOpen: boolean;
  selectedWorkflow: IWorkflow | null;
  selectedCampaign: ICampaign | null;
  actSetModalWorkflowOutputOpen: (payload: boolean) => void;
};

// outputs of the last run of the open workflow on the selected campaign (kept in memory only)
const ModalWorkflowOutput = (props: IProps) => {
  const { isModalWorkflowOutputOpen, selectedWorkflow, selectedCampaign } =
    props;
  const { translate } = useTranslation();
  const { getWorkflowOutput, clearOutputs, outputs } = useGetWorkflowOutput();

  useEffect(() => {
    if (!selectedWorkflow?.id || !selectedCampaign?.id) {
      clearOutputs();
      return;
    }
    if (isModalWorkflowOutputOpen) {
      getWorkflowOutput(selectedWorkflow.id, selectedCampaign.id);
    }
  }, [isModalWorkflowOutputOpen, selectedWorkflow?.id, selectedCampaign?.id]);

  return (
    <Modal
      open={isModalWorkflowOutputOpen}
      title={translate("workflow.lastOutputs")}
      footer={null}
      style={{ top: "5rem" }}
      width="55rem"
      onCancel={() => props.actSetModalWorkflowOutputOpen(false)}
      zIndex={3}
      mask={{ closable: true }}
    >
      <WorkflowOutputs outputs={outputs} />
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    isModalWorkflowOutputOpen: state?.WorkflowRunner?.isModalWorkflowOutputOpen,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    selectedCampaign: state?.Campaign?.selectedCampaign,
  }),
  { actSetModalWorkflowOutputOpen },
)(ModalWorkflowOutput);
