import { useState, useEffect } from "react";
import { Drawer, Form } from "antd";
import { connect } from "react-redux";
import { useNavigate } from "react-router-dom";
import { RootState } from "@/redux/store";
import {
  actSaveSelectedProfileGroup,
  actSaveCreateProfileGroup,
  actSaveUpdateProfileGroup,
} from "@/redux/profileGroup";
import {
  useUpdateProfileGroup,
  useCreateProfileGroup,
  useTranslation,
} from "@/hook";
import { IProfileGroup, IWalletGroup } from "@/electron/type";
import NameNoteField from "@/component/NameNoteField";
import PanelFooter from "@/component/PanelFooter";
import ConfigForm from "./ConfigForm";
import { VIEW_MODE } from "../../constant";

type IModalProps = {
  isModalOpen: boolean;
  setModalOpen: (value: boolean) => void;
  selectedProfileGroup: IProfileGroup | null;
  listWalletGroup: IWalletGroup[];
  actSaveSelectedProfileGroup: (value: IProfileGroup | null) => void;
};

const ModalProfileGroup = (props: IModalProps) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedProfileGroup, listWalletGroup } =
    props;
  const [walletGroupId, setWalletGroupId] = useState<number | null>(null);
  const [listResourceGroupId, setListResourceGroupId] = useState<number[]>([]);
  const navigate = useNavigate();
  const [form] = Form.useForm();

  const {
    updateProfileGroup,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
  } = useUpdateProfileGroup();
  const {
    createProfileGroup,
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
    createdData,
  } = useCreateProfileGroup();

  useEffect(() => {
    form.setFieldsValue({
      name: selectedProfileGroup?.name || "",
      note: selectedProfileGroup?.note || "",
    });

    setWalletGroupId(selectedProfileGroup?.walletGroupId || null);
    setListResourceGroupId(selectedProfileGroup?.listResourceGroupId || []);
  }, [isModalOpen, form, selectedProfileGroup]);

  const onCloseModal = () => {
    setModalOpen(false);

    setTimeout(() => {
      props?.actSaveSelectedProfileGroup(null);
    }, 300);
  };

  useEffect(() => {
    if (!isUpdateLoading && isUpdateSuccess) {
      onCloseModal();
    }
  }, [isUpdateLoading, isUpdateSuccess]);

  useEffect(() => {
    if (!isCreateLoading && isCreateSuccess) {
      onCloseModal();

      if (createdData) {
        navigate(
          `/dashboard/profile?group=${createdData?.id}&mode=${VIEW_MODE.PROFILE}&openModal=true`,
        );
      }
    }
  }, [isCreateLoading, isCreateSuccess, createdData]);

  const onSubmitForm = async () => {
    try {
      const { name, note } = await form.validateFields(["name", "note"]);

      let profileGroup: IProfileGroup = {
        name,
        note,
        listResourceGroupId,
      };
      if (walletGroupId) {
        profileGroup = { ...profileGroup, walletGroupId };
      }

      if (selectedProfileGroup) {
        updateProfileGroup({ ...profileGroup, id: selectedProfileGroup?.id });
      } else {
        createProfileGroup(profileGroup);
      }
    } catch {}
  };

  // Example: "Keeper batch 2 · 2 resource groups"
  const getSummary = () => {
    const walletGroup = listWalletGroup?.find(
      (group) => group?.id === walletGroupId,
    );
    const totalResourceGroup = listResourceGroupId.length;
    const listText: string[] = [];

    if (walletGroup?.name) {
      listText.push(walletGroup.name);
    }
    if (totalResourceGroup === 1) {
      listText.push(`1 ${translate("profile.resourceGroupUnit")}`);
    }
    if (totalResourceGroup > 1) {
      listText.push(
        `${totalResourceGroup} ${translate("profile.resourceGroupsUnit")}`,
      );
    }

    return listText.join(" · ");
  };

  return (
    <Drawer
      open={isModalOpen}
      title={
        !selectedProfileGroup
          ? translate("profile.createProfileGroup")
          : translate("profile.editProfileGroup")
      }
      placement="right"
      size="60rem"
      onClose={onCloseModal}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <PanelFooter
          summary={getSummary()}
          isUpdate={Boolean(selectedProfileGroup)}
          loading={isCreateLoading || isUpdateLoading}
          onCancel={onCloseModal}
          onSubmit={onSubmitForm}
        />
      }
    >
      <Form layout="vertical" form={form}>
        <NameNoteField namePlaceholder={translate("enterGroupName")} />
      </Form>

      <ConfigForm
        setWalletGroupId={setWalletGroupId}
        walletGroupId={walletGroupId}
        listResourceGroupId={listResourceGroupId}
        setListResourceGroupId={setListResourceGroupId}
      />
    </Drawer>
  );
};

export default connect(
  (state: RootState) => ({
    selectedProfileGroup: state?.ProfileGroup?.selectedProfileGroup,
    listWalletGroup: state?.WalletGroup?.listWalletGroup,
  }),
  {
    actSaveSelectedProfileGroup,
    actSaveCreateProfileGroup,
    actSaveUpdateProfileGroup,
  },
)(ModalProfileGroup);
