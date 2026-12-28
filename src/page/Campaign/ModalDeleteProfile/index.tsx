import { useEffect, useMemo, useState } from "react";
import _ from "lodash";
import { Modal, Steps, Button, Row } from "antd";
import { useTranslation } from "@/hook";
import { MESSAGE } from "@/electron/constant";
import { Wrapper } from "./style";

type IProps = {
  isModalOpen: boolean;
  setModalOpen: (value: boolean) => void;
  isDeleteCampaign: boolean;
};

const ModalDeleteProfile = (props: IProps) => {
  const { isModalOpen, setModalOpen, isDeleteCampaign } = props;

  const [deleteFolderProgress, setDeleteFolderProgress] = useState(0);
  const [deleteProfileProgress, setDeleteProfileProgress] = useState(0);
  const [deleteScheduleProgress, setDeleteScheduleProgress] = useState(0);
  const [deleteCampaignProgress, setDeleteCampaignProgress] = useState(0);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { translate } = useTranslation();

  useEffect(() => {
    const listUnsubscribe = [
      window?.electron?.on(
        MESSAGE.DELETE_PROFILE_FOLDER_PROGRESS_RES,
        (_event: any, payload: any) => {
          setDeleteFolderProgress(payload?.data);
        },
      ),
      window?.electron?.on(
        MESSAGE.DELETE_CAMPAIGN_PROFILE_PROGRESS_RES,
        (_event: any, payload: any) => {
          setDeleteProfileProgress(payload?.data);
        },
      ),
      window?.electron?.on(MESSAGE.DELETE_STEP_RELATED_TO_CAMPAIGN_RES, () => {
        setDeleteScheduleProgress(100);
      }),
      window?.electron?.on(
        MESSAGE.DELETE_CAMPAIGN_PROFILE_RES,
        (_event: any, payload: any) => {
          setDeleteError(payload?.error || null);
        },
      ),
      window?.electron?.on(
        MESSAGE.DELETE_CAMPAIGN_RES,
        (_event: any, payload: any) => {
          if (payload?.error) {
            setDeleteError(payload.error);
            return;
          }
          setDeleteCampaignProgress(100);
        },
      ),
    ];

    return () => {
      listUnsubscribe.forEach((unsubscribe) => unsubscribe?.());
    };
  }, []);

  const step = useMemo(() => {
    if (deleteFolderProgress !== 100) {
      return 0;
    }

    if (deleteProfileProgress !== 100) {
      return 1;
    }

    if (deleteScheduleProgress !== 100) {
      return 2;
    }

    if (deleteCampaignProgress !== 100) {
      return 3;
    }

    return 4;
  }, [
    deleteFolderProgress,
    deleteProfileProgress,
    deleteScheduleProgress,
    deleteCampaignProgress,
  ]);

  const percentage = useMemo(() => {
    if (deleteFolderProgress !== 100) {
      return deleteFolderProgress;
    }

    if (deleteProfileProgress !== 100) {
      return deleteProfileProgress;
    }

    if (deleteScheduleProgress !== 100) {
      return deleteScheduleProgress;
    }

    return deleteCampaignProgress;
  }, [
    deleteFolderProgress,
    deleteProfileProgress,
    deleteScheduleProgress,
    deleteCampaignProgress,
  ]);

  const allowClose = useMemo(() => {
    if (deleteError) {
      return true;
    }

    if (isDeleteCampaign) {
      return step === 4 && deleteCampaignProgress === 100;
    }

    return step === 2 && deleteProfileProgress === 100;
  }, [
    isDeleteCampaign,
    step,
    deleteCampaignProgress,
    deleteProfileProgress,
    deleteError,
  ]);

  const onCloseModal = () => {
    setModalOpen(false);

    setTimeout(() => {
      setDeleteFolderProgress(0);
      setDeleteProfileProgress(0);
      setDeleteScheduleProgress(0);
      setDeleteCampaignProgress(0);
      setDeleteError(null);
    }, 1000);
  };

  const getStepStatus = (index: number) => {
    if (step === index) {
      return deleteError ? "error" : "process";
    }
    if (step > index) {
      return "finish";
    }
    return "wait";
  };

  const getStepDescription = (index: number, progress: number) => {
    if (step === index && deleteError) {
      return deleteError;
    }
    return `${progress}%`;
  };

  return (
    <Modal
      open={isModalOpen}
      footer={null}
      title={
        isDeleteCampaign
          ? translate("campaign.deleteCampaignProgress")
          : translate("campaign.deleteProfileProgress")
      }
      mask={{ closable: false }}
      closeIcon={null}
    >
      <Wrapper>
        <Steps
          orientation="vertical"
          current={step}
          percent={percentage}
          items={_.slice(
            [
              {
                title: (
                  <span className="step-label">
                    {translate("campaign.deleteProfileFolder")}
                  </span>
                ),
                description: getStepDescription(0, deleteFolderProgress),
                status: getStepStatus(0),
              },
              {
                title: (
                  <span className="step-label">
                    {translate("campaign.deleteProfileInDatabase")}
                  </span>
                ),
                description: getStepDescription(1, deleteProfileProgress),
                status: getStepStatus(1),
              },
              {
                title: (
                  <span className="step-label">
                    {translate("campaign.deleteScheduleByCampaign")}
                  </span>
                ),
                description: getStepDescription(2, deleteScheduleProgress),
                status: getStepStatus(2),
              },
              {
                title: (
                  <span className="step-label">
                    {translate("campaign.deleteCampaignInDatabase")}
                  </span>
                ),
                description: getStepDescription(3, deleteCampaignProgress),
                status: getStepStatus(3),
              },
            ],
            0,
            isDeleteCampaign ? 4 : 2,
          )}
        />

        <Row justify="end">
          <Button type="primary" onClick={onCloseModal} loading={!allowClose}>
            {translate("close")}
          </Button>
        </Row>
      </Wrapper>
    </Modal>
  );
};

export default ModalDeleteProfile;
