import { useState, useEffect, useMemo } from "react";
import { Modal, InputNumber, Select, Form, Alert } from "antd";
import qs from "qs";
import { connect } from "react-redux";
import _ from "lodash";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import {
  useCreateProfile,
  useGetListProfileGroup,
  useTranslation,
} from "@/hook";
import { IProfileGroup, IResourceGroup } from "@/electron/type";
import { actSaveSelectedProfileGroup } from "@/redux/profileGroup";
import PanelFooter from "@/component/PanelFooter";
import SectionCard from "@/component/SectionCard";
import ProfileConfigChart from "../../ProfileConfigChart";
import { FooterWrapper, ModalWrapper } from "./style";
import { VIEW_MODE } from "../../constant";

type IModalProfileProps = {
  isModalOpen: boolean;
  setModalOpen: (value: boolean) => void;
  selectedProfileGroup: IProfileGroup | null;
  listProfileGroup: IProfileGroup[];
  actSaveSelectedProfileGroup: (payload: IProfileGroup | null) => void;
  setShouldRefetch: (value: boolean) => void;
};

const ModalProfile = (props: IModalProfileProps) => {
  const { translate } = useTranslation();
  const {
    isModalOpen,
    setModalOpen,
    selectedProfileGroup,
    listProfileGroup,
    setShouldRefetch,
  } = props;
  const [numberOfProfile, setNumberOfProfile] = useState(1);
  const [form] = Form.useForm();
  const { getListProfileGroup } = useGetListProfileGroup();
  const navigate = useNavigate();

  const location = useLocation();
  const { search } = location;
  const { group } = qs.parse(search, { ignoreQueryPrefix: true });

  const {
    createProfile,
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
  } = useCreateProfile();

  useEffect(() => {
    if (group) {
      props?.actSaveSelectedProfileGroup(
        _.find(
          listProfileGroup,
          (profileGroup: IProfileGroup) => profileGroup?.id === Number(group),
        ) || null,
      );
    }
  }, [group, listProfileGroup]);

  useEffect(() => {
    getListProfileGroup({
      page: 1,
      pageSize: 1000,
    });
  }, []);

  const maxProfile = useMemo(() => {
    const listCount = [
      ..._.map(
        selectedProfileGroup?.listResourceGroup,
        (group: IResourceGroup) => group?.totalResource,
      ),
      selectedProfileGroup?.walletGroup?.totalWallet,
    ];

    return _.max(listCount) || 0;
  }, [selectedProfileGroup]);

  useEffect(() => {
    setNumberOfProfile(maxProfile);
  }, [maxProfile]);

  const onCloseModal = () => {
    setModalOpen(false);
    navigate(
      `/dashboard/profile?group=${selectedProfileGroup?.id}&mode=${VIEW_MODE.PROFILE}`,
      { replace: true },
    );
  };

  useEffect(() => {
    if (!isCreateLoading && isCreateSuccess) {
      setShouldRefetch(true);
      onCloseModal();
    }
  }, [isCreateLoading, isCreateSuccess]);

  const onSubmitForm = async () => {
    if (selectedProfileGroup) {
      createProfile({
        numberOfProfile,
        walletGroupId: selectedProfileGroup?.walletGroup?.id!,
        listResourceGroupId: selectedProfileGroup?.listResourceGroupId!,
        groupId: selectedProfileGroup?.id!,
      });
    }
  };

  const onClickPercent = (value: number) => {
    setNumberOfProfile(Math.round((maxProfile * value) / 100));
  };

  const onChangeInput = (value: number | null) => {
    setNumberOfProfile(value || 0);
  };

  const listOption = maxProfile >= 4 ? [25, 50, 75, 100] : [50, 100];

  // Example: "300 profiles"
  const getSummary = () => {
    if (maxProfile === 0) {
      return "";
    }
    const profileText =
      numberOfProfile === 1
        ? translate("campaign.profileUnit")
        : translate("campaign.profilesUnit");
    return `${numberOfProfile} ${profileText}`;
  };

  return (
    <Modal
      open={isModalOpen}
      title={translate("profile.createNewProfile")}
      onCancel={onCloseModal}
      mask={{ closable: false }}
      footer={
        <FooterWrapper>
          <PanelFooter
            summary={getSummary()}
            isUpdate={false}
            loading={isCreateLoading}
            disabled={maxProfile === 0 || numberOfProfile === 0}
            onCancel={onCloseModal}
            onSubmit={onSubmitForm}
          />
        </FooterWrapper>
      }
      width="45rem"
      destroyOnHidden={true}
    >
      <ModalWrapper>
        <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
          <Form.Item label={`${translate("groupName")}:`}>
            <Select
              size="large"
              className="custom-select"
              options={listProfileGroup?.map((group: IProfileGroup) => ({
                value: group?.id,
                label: group?.name,
              }))}
              value={selectedProfileGroup?.id}
              disabled={true}
            />
          </Form.Item>
        </Form>

        <div className="chart">
          <ProfileConfigChart
            listResourceGroup={selectedProfileGroup?.listResourceGroup || []}
            listWalletGroup={
              selectedProfileGroup?.walletGroup
                ? [selectedProfileGroup?.walletGroup]
                : []
            }
          />
        </div>

        <SectionCard
          title={translate("profile.numberOfProfile")}
          description={`${translate("profile.upTo")} ${maxProfile} ${translate("profile.fromThisGroup")}`}
        >
          <InputNumber
            value={numberOfProfile}
            size="large"
            className="custom-input"
            style={{ width: "100%" }}
            onChange={onChangeInput}
            min={1}
            max={maxProfile}
          />

          <div className="list-percent">
            {listOption?.map((value: number) => (
              <button
                type="button"
                className={
                  Math.round((maxProfile * value) / 100) === numberOfProfile
                    ? "percent active"
                    : "percent"
                }
                key={value}
                onClick={() => onClickPercent(value)}
              >
                {value}%
              </button>
            ))}
          </div>
        </SectionCard>

        {maxProfile === 0 && (
          <Alert
            title={translate("profile.cannotCreateProfileWarning")}
            type="warning"
            showIcon
            closable={false}
          />
        )}
      </ModalWrapper>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    selectedProfile: state?.Profile?.selectedProfile,
    selectedProfileGroup: state?.ProfileGroup?.selectedProfileGroup,
    listProfileGroup: state?.ProfileGroup?.listProfileGroup,
  }),
  { actSaveSelectedProfileGroup },
)(ModalProfile);
