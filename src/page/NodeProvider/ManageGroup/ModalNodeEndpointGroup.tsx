import { useEffect, useRef } from "react";
import { Modal, Form, Input, InputNumber, Select } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { actSaveSelectedNodeEndpointGroup } from "@/redux/nodeEndpointGroup";
import {
  useUpdateNodeEndpointGroup,
  useCreateNodeEndpointGroup,
  useTranslation,
} from "@/hook";
import { CHAIN_TYPE } from "@/electron/constant";
import { getChainConfig } from "@/service/util";
import { ChainWrapper } from "./style";

const { Option } = Select;
const { TextArea } = Input;

const ModalNodeEndpointGroup = (props: any) => {
  const { translate } = useTranslation();
  const { isModalOpen, setModalOpen, selectedNodeEndpointGroup } = props;
  const [form] = Form.useForm();
  const inputRef = useRef<HTMLInputElement>(null);
  const { locale } = useTranslation();

  const {
    updateNodeEndpointGroup,
    loading: isUpdateLoading,
    isSuccess: isUpdateSuccess,
  } = useUpdateNodeEndpointGroup();
  const {
    createNodeEndpointGroup,
    loading: isCreateLoading,
    isSuccess: isCreateSuccess,
  } = useCreateNodeEndpointGroup();

  useEffect(() => {
    if (isModalOpen) {
      setTimeout(() => {
        inputRef?.current?.focus();
      }, 100);
    }
    form.setFieldsValue({
      name: selectedNodeEndpointGroup?.name || "",
      note: selectedNodeEndpointGroup?.note || "",
      requestsPerSecond: selectedNodeEndpointGroup?.requestsPerSecond,
      chainType: selectedNodeEndpointGroup?.chainType || CHAIN_TYPE.EVM,
    });
  }, [isModalOpen, form, selectedNodeEndpointGroup]);

  const onCloseModal = () => {
    setModalOpen(false);

    setTimeout(() => {
      props?.actSaveSelectedNodeEndpointGroup(null);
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
    }
  }, [isCreateLoading, isCreateSuccess]);

  const onSubmitForm = async () => {
    try {
      const { name, chainType, note, requestsPerSecond } =
        await form.validateFields([
          "name",
          "note",
          "chainType",
          "requestsPerSecond",
        ]);

      if (selectedNodeEndpointGroup) {
        updateNodeEndpointGroup({
          name,
          chainType,
          note,
          requestsPerSecond: requestsPerSecond || null,
          id: selectedNodeEndpointGroup?.id,
        });
        return;
      }

      createNodeEndpointGroup({
        name,
        chainType,
        note,
        requestsPerSecond: requestsPerSecond || null,
      });
    } catch {}
  };

  return (
    <Modal
      destroyOnHidden
      open={isModalOpen}
      title={
        !selectedNodeEndpointGroup
          ? translate("nodeProvider.createGroup")
          : translate("nodeProvider.editGroup")
      }
      onCancel={onCloseModal}
      mask={{ closable: false }}
      okText={
        !selectedNodeEndpointGroup
          ? translate("button.createNew")
          : translate("button.update")
      }
      cancelText={translate("cancel")}
      width="45rem"
      onOk={onSubmitForm}
      confirmLoading={isCreateLoading || isUpdateLoading}
    >
      <Form layout="vertical" form={form} style={{ marginTop: "2rem" }}>
        <Form.Item
          label={`${translate("name")}:`}
          name="name"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Input
            placeholder={translate("nodeProvider.groupNamePlaceholder")}
            className="custom-input"
            size="large"
            // @ts-ignore
            ref={inputRef}
          />
        </Form.Item>

        <Form.Item
          label={`${translate("wallet.blockchainType")}:`}
          name="chainType"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Select
            placeholder={translate("wallet.egBlockchainType")}
            size="large"
            className="custom-select"
          >
            {getChainConfig(locale)?.map((config: any) => {
              return (
                <Option key={config?.key}>
                  <ChainWrapper>
                    <div className="icon">
                      <img src={config?.image} alt="" />
                    </div>
                    <span className="text">{config?.name}</span>
                  </ChainWrapper>
                </Option>
              );
            })}
          </Select>
        </Form.Item>

        <Form.Item
          label={`${translate("nodeProvider.requestsPerSecond")}:`}
          name="requestsPerSecond"
          tooltip={translate("nodeProvider.requestsPerSecondTooltip")}
        >
          <InputNumber
            className="custom-input"
            size="large"
            min={1}
            precision={0}
            placeholder={translate("nodeProvider.noLimit")}
            style={{ width: "100%" }}
          />
        </Form.Item>

        <Form.Item label={`${translate("describe")}:`} name="note">
          <TextArea
            placeholder={translate("nodeProvider.groupNotePlaceholder")}
            rows={3}
            className="custom-input"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    selectedNodeEndpointGroup:
      state?.NodeEndpointGroup?.selectedNodeEndpointGroup,
  }),
  {
    actSaveSelectedNodeEndpointGroup,
  },
)(ModalNodeEndpointGroup);
