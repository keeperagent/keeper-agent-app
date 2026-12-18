import { Fragment, useEffect, useMemo, useState } from "react";
import { Modal, Form, Select, Row, Button } from "antd";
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
import { ICampaign, IPipeline } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper, OptionWrapper } from "./style";

const { Option, OptGroup } = Select;

type IProps = {
  isModalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  pipeline: IPipeline | null;
  presetCampaignId?: number; // set when opened from a campaign — the campaign is fixed
  isRerun?: boolean;
  onRunStarted?: (pipelineId: number) => void;
  listCampaign: ICampaign[];
};

const ModalRunPipeline = (props: IProps) => {
  const {
    isModalOpen,
    setModalOpen,
    pipeline,
    presetCampaignId,
    isRerun,
    onRunStarted,
    listCampaign,
  } = props;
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
      const isPresetCampaignLoaded = (listCampaign || []).some(
        (campaign: ICampaign) => campaign?.id === presetCampaignId,
      );
      if (!isPresetCampaignLoaded) {
        getListCampaign({ page: 1, pageSize: 1000 });
      }
      setCampaignId(undefined);
      setEncryptKey("");
      form.resetFields();
    }
  }, [isModalOpen]);

  const listLinkedCampaign = useMemo(
    () =>
      (listCampaign || []).filter((campaign: ICampaign) =>
        (campaign?.listPipelineId || []).includes(pipeline?.id!),
      ),
    [listCampaign, pipeline?.id],
  );
  const listOtherCampaign = useMemo(
    () =>
      (listCampaign || []).filter(
        (campaign: ICampaign) =>
          !(campaign?.listPipelineId || []).includes(pipeline?.id!),
      ),
    [listCampaign, pipeline?.id],
  );

  useEffect(() => {
    if (!isModalOpen || form.getFieldValue("campaignId")) {
      return;
    }
    let defaultCampaignId: number | undefined = presetCampaignId;
    if (!defaultCampaignId && listLinkedCampaign.length === 1) {
      defaultCampaignId = listLinkedCampaign[0]?.id;
    }
    if (defaultCampaignId) {
      onChangeCampaign(defaultCampaignId);
      form.setFieldValue("campaignId", defaultCampaignId);
    }
  }, [isModalOpen, presetCampaignId, listLinkedCampaign]);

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

  const renderCampaignOption = (campaign: ICampaign) => (
    <Option key={campaign?.id} value={campaign?.id} label={campaign?.name}>
      <OptionWrapper>
        <div className="name">{campaign?.name || EMPTY_STRING}</div>
        <div className="description">{campaign?.note || EMPTY_STRING}</div>
      </OptionWrapper>
    </Option>
  );

  const onCloseModal = () => {
    setModalOpen(false);
  };

  const onRun = async () => {
    try {
      await form.validateFields(["campaignId"]);
      runPipelineNow(
        pipeline?.id!,
        campaignId!,
        encryptKey || undefined,
        isRerun,
      );
      onRunStarted?.(pipeline?.id!);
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
      width="50rem"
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
              disabled={Boolean(presetCampaignId)}
              onChange={onChangeCampaign}
              optionLabelProp="label"
              showSearch
              filterOption={(input, option) =>
                (option?.label as string)
                  ?.toLowerCase()
                  .includes(input.toLowerCase())
              }
            >
              {listLinkedCampaign.length > 0 && (
                <OptGroup label={translate("pipeline.linkedCampaigns")}>
                  {listLinkedCampaign.map(renderCampaignOption)}
                </OptGroup>
              )}
              {listLinkedCampaign.length > 0 &&
                listOtherCampaign.length > 0 && (
                  <OptGroup label={translate("pipeline.otherCampaigns")}>
                    {listOtherCampaign.map(renderCampaignOption)}
                  </OptGroup>
                )}
              {listLinkedCampaign.length === 0 && (
                <Fragment>
                  {listOtherCampaign.map(renderCampaignOption)}
                </Fragment>
              )}
            </Select>
          </Form.Item>

          <Form.Item
            label={`${translate("wallet.encryptKey")}:`}
            name="encryptKey"
          >
            <PasswordInput
              name="encryptKey"
              placeholder={translate("wallet.encryptKey")}
              onChange={onChangeEncryptKey}
              extendClass="run-pipeline-encryptKey"
              initialValue={hasEncryptKey ? "•" : ""}
              shouldHideValue={true}
            />
          </Form.Item>
        </Form>
      </Wrapper>
    </Modal>
  );
};

export default connect((state: RootState) => ({
  listCampaign: state?.Campaign?.listCampaign,
}))(ModalRunPipeline);
