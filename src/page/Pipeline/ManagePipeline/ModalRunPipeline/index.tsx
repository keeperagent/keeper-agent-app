import { useEffect, useState } from "react";
import { Modal, Form, Select, Row, Button, Tooltip } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useTranslation,
  useGetListCampaign,
  useGetCacheEncryptKey,
  useSetCacheEncryptKey,
  useRunPipelineNow,
} from "@/hook";
import { PasswordInput } from "@/component/Input";
import { QuestionIcon } from "@/component/Icon";
import { ICampaign, IPipeline } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, OptionWrapper } from "./style";

const { Option } = Select;

type IProps = {
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  pipeline: IPipeline | null;
  listCampaign: ICampaign[];
};

const ModalRunPipeline = (props: IProps) => {
  const { isModalOpen, setModalOpen, pipeline, listCampaign } = props;
  const { translate } = useTranslation();
  const [form] = Form.useForm();
  const [campaignId, setCampaignId] = useState<number | undefined>(undefined);
  const [encryptKey, setEncryptKey] = useState("");

  const { getListCampaign } = useGetListCampaign();
  const { getCacheEncryptKey, hasEncryptKey, cachedEncryptKey } =
    useGetCacheEncryptKey();
  const { setCacheEncryptKey } = useSetCacheEncryptKey();
  const { runPipelineNow, loading: isRunLoading } = useRunPipelineNow();

  useEffect(() => {
    if (isModalOpen) {
      getListCampaign({ page: 1, pageSize: 1000 });
      setCampaignId(undefined);
      setEncryptKey("");
      form.resetFields();
    }
  }, [isModalOpen]);

  useEffect(() => {
    setEncryptKey(cachedEncryptKey);
    form.setFieldValue("encryptKey", cachedEncryptKey ? "•" : "");
  }, [cachedEncryptKey]);

  const onChangeCampaign = (value: number) => {
    setCampaignId(value);
    setEncryptKey("");
    form.setFieldValue("encryptKey", "");
    getCacheEncryptKey(value);
  };

  const onChangeEncryptKey = (value: string) => {
    setEncryptKey(value);
    if (campaignId) {
      setCacheEncryptKey(campaignId, value);
    }
  };

  const onCloseModal = () => {
    setModalOpen(false);
  };

  const onRun = async () => {
    try {
      await form.validateFields(["campaignId"]);
      runPipelineNow(pipeline?.id!, campaignId!, encryptKey || undefined);
      onCloseModal();
    } catch {}
  };

  return (
    <Modal
      title={translate("pipeline.runPipeline")}
      open={isModalOpen}
      destroyOnHidden={true}
      onCancel={onCloseModal}
      footer={
        <Row justify="end">
          <Button type="primary" loading={isRunLoading} onClick={onRun}>
            {translate("pipeline.run")}
          </Button>
        </Row>
      }
    >
      <Wrapper>
        <Form layout="vertical" form={form}>
          <Form.Item
            label={`${translate("pipeline.runOnCampaign")}:`}
            name="campaignId"
            rules={[
              { required: true, message: translate("form.requiredField") },
            ]}
          >
            <Select
              size="large"
              className="custom-select"
              placeholder={translate("schedule.selectCampaign")}
              value={campaignId}
              onChange={onChangeCampaign}
              optionLabelProp="label"
              showSearch
              filterOption={(input, option) =>
                (option?.label as string)
                  ?.toLowerCase()
                  .includes(input.toLowerCase())
              }
            >
              {listCampaign?.map((campaign: ICampaign) => (
                <Option
                  key={campaign?.id}
                  value={campaign?.id}
                  label={campaign?.name}
                >
                  <OptionWrapper>
                    <div className="name">{campaign?.name || EMPTY_STRING}</div>
                    <div className="description">
                      {campaign?.note || EMPTY_STRING}
                    </div>
                  </OptionWrapper>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={`${translate("wallet.encryptKey")}:`}
            name="encryptKey"
          >
            <div className="encrypt-key-row">
              <PasswordInput
                name="encryptKey"
                placeholder={translate("wallet.encryptKey")}
                onChange={onChangeEncryptKey}
                extendClass="run-pipeline-encryptKey"
                initialValue={hasEncryptKey ? "•" : ""}
                shouldHideValue={true}
              />
              <Tooltip title={translate("workflow.encryptProfile")}>
                <QuestionIcon />
              </Tooltip>
            </div>
          </Form.Item>
        </Form>
      </Wrapper>
    </Modal>
  );
};

export default connect((state: RootState) => ({
  listCampaign: state?.Campaign?.listCampaign,
}))(ModalRunPipeline);
