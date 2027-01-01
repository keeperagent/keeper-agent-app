import { useEffect, useState } from "react";
import { Modal, Form } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation, useUpdateWorkflow } from "@/hook";
import SectionCard from "@/component/SectionCard";
import RoundForm from "@/component/ModalCampaign/RoundForm";
import ScreenSizeField from "@/component/ModalCampaign/ScreenSizeField";
import { actSaveSelectedWorkflow } from "@/redux/workflow";
import { actSetShowModalSetting } from "@/redux/workflowRunner";
import { IWorkflow } from "@/electron/type";

const defaultScreenSize = {
  width: 500,
  height: 800,
};

type IProps = {
  isModalSettingOpen: boolean;
  selectedWorkflow: IWorkflow | null;
  actSaveSelectedWorkflow: (payload: IWorkflow | null) => void;
  actSetShowModalSetting: (payload: boolean) => void;
};

const ModalWorkflowSetting = (props: IProps) => {
  const { isModalSettingOpen, selectedWorkflow } = props;
  const [isFullScreen, setFullScreen] = useState(true);
  const { translate } = useTranslation();
  const [form] = Form.useForm();
  const { updateWorkflow, loading } = useUpdateWorkflow();

  useEffect(() => {
    if (!isModalSettingOpen) {
      return;
    }

    form.setFieldsValue({
      numberOfThread: selectedWorkflow?.numberOfThread || 1,
      numberOfRound: selectedWorkflow?.numberOfRound || 1,
      windowWidth: selectedWorkflow?.windowWidth || defaultScreenSize?.width,
      windowHeight: selectedWorkflow?.windowHeight || defaultScreenSize?.height,
    });
    setFullScreen(
      selectedWorkflow?.isFullScreen === undefined
        ? true
        : Boolean(selectedWorkflow?.isFullScreen),
    );
  }, [isModalSettingOpen, form, selectedWorkflow]);

  const onCloseModal = () => {
    props?.actSetShowModalSetting(false);
  };

  const onSubmitForm = async () => {
    try {
      const values = await form.validateFields([
        "numberOfThread",
        "numberOfRound",
        ...(isFullScreen ? [] : ["windowWidth", "windowHeight"]),
      ]);
      const setting = { ...values, isFullScreen };

      const isUpdated = await updateWorkflow({
        ...setting,
        id: selectedWorkflow?.id,
      });
      if (!isUpdated) {
        return;
      }

      props?.actSaveSelectedWorkflow({ ...selectedWorkflow, ...setting });
      onCloseModal();
    } catch {}
  };

  return (
    <Modal
      destroyOnHidden
      open={isModalSettingOpen}
      title={translate("workflow.configToRunWorkflow")}
      okText={translate("button.update")}
      cancelText={translate("cancel")}
      width="50rem"
      onCancel={onCloseModal}
      onOk={onSubmitForm}
      confirmLoading={loading}
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <RoundForm hasSleepField={false} />

        <SectionCard
          title={translate("campaign.browser")}
          description={translate("campaign.browserDescription")}
        >
          <ScreenSizeField
            isFullScreen={isFullScreen}
            setFullScreen={setFullScreen}
          />
        </SectionCard>
      </Form>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    isModalSettingOpen: state?.WorkflowRunner?.isModalSettingOpen,
  }),
  { actSaveSelectedWorkflow, actSetShowModalSetting },
)(ModalWorkflowSetting);
