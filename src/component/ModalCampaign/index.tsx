import { useState, useEffect, useRef } from "react";
import { Drawer, Form } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedCampaign,
  actSetModalCampaignOpen,
} from "@/redux/campaign";
import {
  useCreateCampaign,
  useUpdateCampaign,
  useTranslation,
  useGetCampaignProfileStatus,
} from "@/hook";
import { PROFILE_TYPE, SORT_ORDER } from "@/electron/constant";
import {
  ICampaign,
  IPipeline,
  IProfileGroup,
  IWorkflow,
} from "@/electron/type";
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import RoundForm from "./RoundForm";
import InfoForm from "./InfoForm";
import BrowserForm from "./BrowserForm";
import { getRoundText, getSelectedName } from "./util";

const defaultScreenSize = {
  width: 500,
  height: 800,
};

// the fields inside the cards that can be closed
const LIST_ROUND_FIELD = [
  "numberOfThread",
  "numberOfRound",
  "sleepBetweenRound",
];
const LIST_BROWSER_FIELD = [
  "proxyGroupId",
  "userAgentCategory",
  "windowWidth",
  "windowHeight",
];

type IProps = {
  isModalOpen: boolean;
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
  listWorkflow: IWorkflow[];
  listPipeline: IPipeline[];
  listProfileGroup: IProfileGroup[];
  isFromWorkflowView: boolean;
  actSetModalCampaignOpen: (payload: boolean) => void;
  actSaveSelectedCampaign: (payload: ICampaign | null) => void;
};

const ModalCampaign = (props: IProps) => {
  const { translate } = useTranslation();
  const {
    isModalOpen,
    selectedCampaign,
    isFromWorkflowView,
    selectedWorkflow,
    listWorkflow,
    listPipeline,
    listProfileGroup,
  } = props;
  const [isUseProxy, setIsUseProxy] = useState(false);
  const [isUseRandomUserAgent, setIsUseRandomUserAgent] = useState(false);
  const [profileType, setProfileType] = useState(PROFILE_TYPE.ALL_PROFILE);
  const [isFullScreen, setFullScreen] = useState(true);
  const [isRoundOpen, setRoundOpen] = useState(false);
  const [isBrowserOpen, setBrowserOpen] = useState(true);

  const [form] = Form.useForm();
  const listWorkflowId = Form.useWatch("listWorkflowId", form) || [];
  const listPipelineId = Form.useWatch("listPipelineId", form) || [];
  const profileGroupId = Form.useWatch("profileGroupId", form);
  const numberOfThread = Form.useWatch("numberOfThread", form) || 0;
  const numberOfRound = Form.useWatch("numberOfRound", form) || 0;
  const roundRef = useRef<HTMLDivElement>(null);
  const {
    updateCampaign,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
    updatedData,
  } = useUpdateCampaign();
  const {
    createCampaign,
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
  } = useCreateCampaign();
  const { getCampaignProfileStatus } = useGetCampaignProfileStatus();

  useEffect(() => {
    if (!isModalOpen) {
      return;
    }

    form.setFieldsValue({
      name: selectedCampaign?.name || null,
      listWorkflowId: selectedCampaign?.listWorkflowId || [],
      listPipelineId: selectedCampaign?.listPipelineId || [],
      profileGroupId: selectedCampaign?.profileGroupId || null,
      numberOfThread: selectedCampaign?.numberOfThread || 1,
      numberOfRound: selectedCampaign?.numberOfRound || 1,
      sleepBetweenRound: selectedCampaign?.sleepBetweenRound || 0,
      isSaveProfile:
        selectedCampaign?.isSaveProfile === undefined
          ? true
          : selectedCampaign?.isSaveProfile,
      isUseProxy: selectedCampaign?.isUseProxy,
      proxyGroupId: selectedCampaign?.proxyGroupId,
      userAgentCategory: selectedCampaign?.userAgentCategory,
      isUseRandomUserAgent: selectedCampaign?.isUseRandomUserAgent,
      windowWidth: selectedCampaign?.windowWidth || defaultScreenSize?.width,
      windowHeight: selectedCampaign?.windowHeight || defaultScreenSize?.height,
      listCampaignProfileId: selectedCampaign?.listCampaignProfileId || [],
      note: selectedCampaign?.note || "",
    });

    setIsUseProxy(Boolean(selectedCampaign?.isUseProxy));
    setFullScreen(
      selectedCampaign?.isFullScreen === undefined
        ? true
        : Boolean(selectedCampaign?.isFullScreen),
    );
    setProfileType(selectedCampaign?.profileType || PROFILE_TYPE.ALL_PROFILE);
    setIsUseRandomUserAgent(Boolean(selectedCampaign?.isUseRandomUserAgent));
  }, [isModalOpen, form, selectedCampaign]);

  useEffect(() => {
    if (isModalOpen) {
      setRoundOpen(isFromWorkflowView);
      setBrowserOpen(true);
    }
  }, [isModalOpen, isFromWorkflowView]);

  const onCloseModal = () => {
    props?.actSetModalCampaignOpen(false);

    if (!isFromWorkflowView) {
      setTimeout(() => {
        props?.actSaveSelectedCampaign(null);
      }, 300);
    }
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();

      if (isFromWorkflowView && updatedData) {
        props?.actSaveSelectedCampaign(updatedData);
        getCampaignProfileStatus(
          updatedData?.id || 0,
          selectedWorkflow?.id || 0,
        );
      }
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  useEffect(() => {
    if (!isCreateLoading && isCreateSuccess) {
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  const onSubmitForm = async () => {
    try {
      const {
        name,
        listWorkflowId,
        listPipelineId,
        profileGroupId,
        note,
        isSaveProfile,
        numberOfThread,
        numberOfRound,
        sleepBetweenRound,
        isUseProxy,
        proxyGroupId,
        userAgentCategory,
        windowWidth,
        windowHeight,
        listCampaignProfileId,
      } = await form.validateFields([
        "name",
        "listWorkflowId",
        "listPipelineId",
        "profileGroupId",
        "note",
        "numberOfThread",
        "numberOfRound",
        "sleepBetweenRound",
        "isSaveProfile",
        "isUseProxy",
        "proxyGroupId",
        "userAgentCategory",
        "windowWidth",
        "windowHeight",
        "listCampaignProfileId",
      ]);

      const data: ICampaign = {
        name,
        listWorkflowId,
        listPipelineId,
        profileGroupId,
        note,
        numberOfThread,
        numberOfRound,
        sleepBetweenRound,
        isSaveProfile,
        isUseProxy,
        proxyGroupId,
        isUseRandomUserAgent,
        userAgentCategory,
        windowWidth,
        windowHeight,
        isFullScreen,
        profileType,
        listCampaignProfileId,
        sortField: selectedCampaign?.sortField || "round",
        sortOrder: selectedCampaign?.sortOrder || SORT_ORDER.ASC,
      };

      if (selectedCampaign) {
        updateCampaign({
          ...data,
          id: selectedCampaign?.id,
        });
      } else {
        const DEFAULT_RELOAD_DURATION = 3;
        createCampaign({
          ...data,
          reloadDuration: DEFAULT_RELOAD_DURATION,
          defaultOpenUrl: "https://iphey.com",
        });
      }
    } catch (err: any) {
      showErrorField(err?.errorFields || []);
    }
  };

  const showErrorField = (listErrorField: { name: string[] }[]) => {
    if (listErrorField.length === 0) {
      return;
    }

    const listFieldName = listErrorField.map((field) => field?.name?.[0]);
    if (listFieldName.some((name) => LIST_ROUND_FIELD.includes(name))) {
      setRoundOpen(true);
    }
    if (listFieldName.some((name) => LIST_BROWSER_FIELD.includes(name))) {
      setBrowserOpen(true);
    }

    // wait until the card is open, that takes 0.25s
    setTimeout(() => {
      form.scrollToField(listFieldName[0], { block: "center" });
    }, 300);
  };

  const onAfterOpenChange = (isOpen: boolean) => {
    if (isOpen && isFromWorkflowView) {
      roundRef?.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Example: "Jupiter swap · Keeper batch 2 · 10 threads · 3 rounds"
  const getSummary = () => {
    const listName = [
      getSelectedName(listWorkflowId, listWorkflow),
      getSelectedName(listPipelineId, listPipeline),
      getSelectedName(profileGroupId ? [profileGroupId] : [], listProfileGroup),
    ].filter(Boolean);

    // nothing picked yet, so nothing useful to say
    if (listName.length === 0) {
      return "";
    }

    return [
      ...listName,
      getRoundText(numberOfThread, numberOfRound, translate),
    ].join(" · ");
  };

  return (
    <Drawer
      open={isModalOpen}
      title={
        !selectedCampaign
          ? translate("campaign.createCampaign")
          : translate("campaign.updateCampaign")
      }
      placement="right"
      size="60rem"
      onClose={onCloseModal}
      afterOpenChange={onAfterOpenChange}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={getSummary()}
          isUpdate={Boolean(selectedCampaign)}
          loading={isCreateLoading || isUpdateLoading}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      <Form layout="vertical" form={form}>
        <NameNoteField
          namePlaceholder={translate("campaign.enterName")}
          isAutoFocus={!isFromWorkflowView}
        />

        <InfoForm setProfileType={setProfileType} profileType={profileType} />

        <div ref={roundRef}>
          <RoundForm isOpen={isRoundOpen} setOpen={setRoundOpen} />
        </div>

        <BrowserForm
          isUseProxy={isUseProxy}
          setIsUseProxy={setIsUseProxy}
          isUseRandomUserAgent={isUseRandomUserAgent}
          setIsUseRandomUserAgent={setIsUseRandomUserAgent}
          isFullScreen={isFullScreen}
          setFullScreen={setFullScreen}
          isOpen={isBrowserOpen}
          setOpen={setBrowserOpen}
        />
      </Form>
    </Drawer>
  );
};

export default connect(
  (state: RootState) => ({
    selectedCampaign: state?.Campaign?.selectedCampaign,
    listProfileGroup: state?.ProfileGroup?.listProfileGroup,
    listWorkflow: state?.Workflow?.listWorkflow,
    listPipeline: state?.Pipeline?.listPipeline,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
    isModalOpen: state?.Campaign?.isModalOpen,
  }),
  {
    actSaveSelectedCampaign,
    actSetModalCampaignOpen,
  },
)(ModalCampaign);
