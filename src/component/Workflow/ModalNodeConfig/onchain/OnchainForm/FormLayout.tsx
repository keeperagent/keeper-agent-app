import { ReactNode, useEffect, useRef } from "react";
import { Form, FormInstance, FormProps, Tabs } from "antd";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import PanelFooter from "@/component/PanelFooter";
import {
  TAB,
  TAB_NAME_EN,
} from "@/component/Workflow/ModalNodeConfig/common/util";
import CommonSetting from "@/component/Workflow/ModalNodeConfig/common/CommonSetting";
import SkipSetting from "@/component/Workflow/ModalNodeConfig/common/SkipSetting";
import { LayoutWrapper } from "./style";

type IProps = {
  form: FormInstance;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isSkip: boolean;
  setIsSkip: (payload: boolean) => void;
  summary: string;
  // the first field of a new step, it gets the focus
  focusField?: string;
  isTimeoutHidden?: boolean;
  onSubmit: () => void;
  onSubmitFailed: FormProps["onFinishFailed"];
  onCloseModal: () => void;
  // the cards of the Detail tab
  children: ReactNode;
};

const MODAL_OPEN_MS = 200; // the modal needs time to open

const LIST_TAB = [TAB.DETAIL, TAB.SETTING, TAB.SKIP].map((tab) => ({
  key: tab,
  label: TAB_NAME_EN[tab],
}));

const FormLayout = (props: IProps) => {
  const { form, activeTab, setActiveTab, isSkip, setIsSkip } = props;
  const { focusField = "amount", isTimeoutHidden } = props;
  const { summary, onSubmit, onSubmitFailed, onCloseModal, children } = props;

  const isModalOpen = useSelector(
    (state: RootState) => state?.WorkflowRunner?.isModalOpen,
  );
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [isModalOpen]);

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }
    const focusTimeout = setTimeout(() => {
      if (!form.getFieldValue(focusField)) {
        form.focusField(focusField);
      }
    }, MODAL_OPEN_MS);
    return () => clearTimeout(focusTimeout);
  }, [isModalOpen, form, focusField]);

  return (
    <LayoutWrapper>
      <Tabs
        onChange={setActiveTab}
        type="card"
        size="small"
        items={LIST_TAB}
        activeKey={activeTab}
      />

      <Form
        layout="vertical"
        form={form}
        initialValues={{ sleep: 0 }}
        onFinish={onSubmit}
        onFinishFailed={onSubmitFailed}
      >
        {activeTab === TAB.DETAIL && (
          <div className="scroll" ref={scrollRef}>
            {children}
          </div>
        )}
        {activeTab === TAB.SETTING && (
          <CommonSetting hideTimeout={isTimeoutHidden} />
        )}
        {activeTab === TAB.SKIP && (
          <SkipSetting form={form} setIsSkip={setIsSkip} isSkip={isSkip} />
        )}
      </Form>

      <div className="footer">
        <PanelFooter
          summary={summary}
          isUpdate
          loading={false}
          onCancel={onCloseModal}
          onSubmit={form.submit}
        />
      </div>
    </LayoutWrapper>
  );
};

export default FormLayout;
