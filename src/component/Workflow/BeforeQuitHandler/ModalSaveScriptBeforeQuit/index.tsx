import { Button, Modal } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation, useUpdateWorkflow } from "@/hook";
import {
  actSetIsSaved,
  actSetAlertBeforeQuit,
  IUndoRedo,
} from "@/redux/workflowRunner";
import { IWorkflowData } from "@/types/interface";
import { IWorkflow } from "@/electron/type";
import { takePendingNavigation } from "@/component/BeforeRouteChangeBlocker/pendingNavigation";

type IProps = {
  selectedWorkflow: IWorkflow | null;
  flowData: IUndoRedo | null;
  actSetIsSaved: (payload: boolean) => void;
  alertBeforeQuit: boolean;
  actSetAlertBeforeQuit: (payload: boolean) => void;
};

const ModalSaveWorkflowBeforeQuit = (props: IProps) => {
  const { translate } = useTranslation();
  const { selectedWorkflow, alertBeforeQuit, flowData } = props;
  const { edges = [], nodes = [] } = flowData?.present || {};
  const { updateWorkflow } = useUpdateWorkflow();

  const onSaveFlow = async () => {
    if (!selectedWorkflow) {
      return;
    }
    const workflowData: IWorkflowData = {
      nodes,
      edges,
    };

    const isWorkflowSaved = await updateWorkflow({
      id: selectedWorkflow.id,
      data: JSON.stringify(workflowData),
    });
    if (!isWorkflowSaved) {
      return;
    }

    props?.actSetIsSaved(true);
    props?.actSetAlertBeforeQuit(false);
    takePendingNavigation()?.();
  };

  const onDiscard = () => {
    props?.actSetAlertBeforeQuit(false);
    takePendingNavigation()?.();
  };

  const onCancel = () => {
    takePendingNavigation();
    props?.actSetAlertBeforeQuit(false);
  };

  return (
    <Modal
      title={translate("workflow.dataIsNotSaved")}
      mask={{ closable: false }}
      onCancel={onCancel}
      open={alertBeforeQuit}
      styles={{ footer: { marginTop: "2.4rem" } }}
      footer={[
        <Button key="no" onClick={onDiscard}>
          {translate("no")}
        </Button>,
        <Button key="yes" type="primary" onClick={onSaveFlow}>
          {translate("yes")}
        </Button>,
      ]}
    >
      {translate("workflow.saveBeforeQuitDescription")}
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    flowData: state?.WorkflowRunner?.flowData,
    alertBeforeQuit: state?.WorkflowRunner?.alertBeforeQuit,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
  }),
  { actSetIsSaved, actSetAlertBeforeQuit },
)(ModalSaveWorkflowBeforeQuit);
