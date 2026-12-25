import { Fragment, useEffect, useState, useMemo } from "react";
import { Tabs, Form, Input, Row, Button, Alert } from "antd";
import { ICheckElementExistNodeConfig } from "@/electron/type";
import { DEFAULT_TIMEOUT, NODE_ACTION } from "@/electron/simulator/constant";
import { SELECTOR_TYPE, SELECTOR_NAME, NODE_STATUS } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { TagOption, Code } from "@/component";
import { SAMPLE_XPATH } from "@/config/constant";
import { Wrapper, HelpWrapper } from "./style";
import {
  TAB,
  TAB_NAME_EN,
} from "@/component/Workflow/ModalNodeConfig/common/util";
import CommonSetting from "@/component/Workflow/ModalNodeConfig/common/CommonSetting";
import SkipSetting from "@/component/Workflow/ModalNodeConfig/common/SkipSetting";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";
import { FormLabelWrapper } from "@/component/Workflow/ModalNodeConfig/common/sharedStyle";

const { TextArea } = Input;

type Props = {
  onCloseModal: () => any;
  onSaveNodeConfig: (config: ICheckElementExistNodeConfig) => void;
  config: ICheckElementExistNodeConfig;
  isModalOpen: boolean;
};

const CheckElementExist = (props: Props) => {
  const { translate, locale } = useTranslation();
  const { onCloseModal, onSaveNodeConfig, config, isModalOpen } = props;

  const [activeTab, setActiveTab] = useState(TAB.DETAIL);
  const [isSkip, setIsSkip] = useState(false);
  const [mode, setMode] = useState(SELECTOR_TYPE.CSS_SELECTOR);
  const [form] = Form.useForm();

  const TAB_NAME = useMemo(() => {
    return TAB_NAME_EN;
  }, [locale]);

  useEffect(() => {
    form.setFieldsValue({
      name: config?.name,
      sleep: config?.sleep,
      timeout: config?.timeout || DEFAULT_TIMEOUT / 1000,
      cssSelector: config?.cssSelector,
      xPathSelector: config?.xPathSelector,
      variable: config?.variable || "IS_SWAP_BUTTON_EXIST",
      leftSide: config?.skipSetting?.leftSide,
      condition: config?.skipSetting?.condition,
      rightSide: config?.skipSetting?.rightSide,
      alertTelegramWhenError: config?.alertTelegramWhenError,
      retry: config?.retry || 0,
    });
    setMode(config?.selectorType || SELECTOR_TYPE.CSS_SELECTOR);
    setIsSkip(Boolean(config?.skipSetting?.isSkip));
    setActiveTab(TAB.DETAIL);
  }, [isModalOpen, config, form]);

  const onChange = (key: string) => {
    setActiveTab(key);
  };

  const onSubmit = async () => {
    try {
      const {
        sleep,
        name,
        timeout,
        cssSelector,
        xPathSelector,
        variable,
        leftSide,
        condition,
        rightSide,
        alertTelegramWhenError,
        retry,
      } = await form?.validateFields([
        "name",
        "sleep",
        "timeout",
        "cssSelector",
        "xPathSelector",
        "variable",
        "leftSide",
        "condition",
        "rightSide",
        "alertTelegramWhenError",
        "retry",
      ]);
      onSaveNodeConfig({
        name,
        sleep,
        timeout,
        selectorType: mode,
        cssSelector,
        xPathSelector,
        variable,
        status: NODE_STATUS.RUN,
        onError: NODE_ACTION.CONTINUE_RUN,
        onSuccess: NODE_ACTION.CONTINUE_RUN,
        skipSetting: {
          leftSide,
          rightSide,
          condition,
          isSkip,
        },
        alertTelegramWhenError,
        retry,
      });
      onCloseModal();
    } catch {}
  };

  return (
    <Wrapper>
      <Tabs
        onChange={onChange}
        type="card"
        size="small"
        items={[
          {
            label: TAB_NAME[TAB.DETAIL],
            key: TAB.DETAIL,
          },
          {
            label: TAB_NAME[TAB.SETTING],
            key: TAB.SETTING,
          },
          {
            label: TAB_NAME[TAB.SKIP],
            key: TAB.SKIP,
          },
        ]}
        activeKey={activeTab}
      />

      <Form layout="vertical" form={form} initialValues={{ sleep: 0 }}>
        {activeTab === TAB.DETAIL && (
          <Fragment>
            <Form.Item
              label={`${translate("workflow.variableToSaveResult")}:`}
              name="variable"
              rules={[
                {
                  required: true,
                  message: translate("form.requiredField"),
                },
              ]}
            >
              <Input
                placeholder={translate(
                  "workflow.variableToSaveResultPlaceholder",
                )}
                className="custom-input"
                size="large"
                onInput={(e) =>
                  ((e.target as HTMLInputElement).value = (
                    e.target as HTMLInputElement
                  )?.value
                    .toUpperCase()
                    ?.replaceAll(" ", ""))
                }
              />
            </Form.Item>

            <Form.Item style={{ marginTop: "-0.5rem" }}>
              <Alert
                title={
                  <span>
                    {translate("workflow.checkElementExistHelper1")}{" "}
                    <strong>TRUE</strong>{" "}
                    {translate("workflow.checkElementExistHelper2")}{" "}
                    <strong>FALSE</strong>{" "}
                    {translate("workflow.checkElementExistHelper3")}
                  </span>
                }
                type="info"
                showIcon
                className="help"
              />
            </Form.Item>

            <div className="mode">
              <TagOption
                content={SELECTOR_NAME[SELECTOR_TYPE.CSS_SELECTOR]}
                checked={mode === SELECTOR_TYPE.CSS_SELECTOR}
                onClick={() => setMode(SELECTOR_TYPE.CSS_SELECTOR)}
                style={{ fontSize: "1.1rem" }}
              />

              <TagOption
                content={SELECTOR_NAME[SELECTOR_TYPE.XPATH_SELECTOR]}
                checked={mode === SELECTOR_TYPE.XPATH_SELECTOR}
                onClick={() => setMode(SELECTOR_TYPE.XPATH_SELECTOR)}
                style={{ fontSize: "1.1rem" }}
              />
            </div>

            {mode === SELECTOR_TYPE.CSS_SELECTOR && (
              <Form.Item
                label={
                  <FormLabelWrapper>
                    <span className="text">CSS selector:</span>
                    <WorkflowVariable form={form} fieldName="cssSelector" />
                  </FormLabelWrapper>
                }
                name="cssSelector"
              >
                <TextArea
                  placeholder={translate("workflow.enterCssSelector")}
                  className="custom-input"
                  size="large"
                  rows={2}
                />
              </Form.Item>
            )}

            {mode === SELECTOR_TYPE.XPATH_SELECTOR && (
              <Fragment>
                <Form.Item
                  label={
                    <FormLabelWrapper>
                      <span className="text">XPath selector:</span>
                      <WorkflowVariable form={form} fieldName="xPathSelector" />
                    </FormLabelWrapper>
                  }
                  name="xPathSelector"
                >
                  <TextArea
                    placeholder={translate("workflow.enterCssSelector")}
                    className="custom-input"
                    size="large"
                    rows={2}
                  />
                </Form.Item>

                <Form.Item style={{ marginTop: "-0.5rem" }}>
                  <Alert
                    title={
                      <HelpWrapper>
                        <div className="title">
                          {translate("select.example")} <strong>button</strong>{" "}
                          {translate("containWord")}{" "}
                          <strong>Connect Wallet</strong> ,{" "}
                          {translate("pleaseEnter")}:
                        </div>

                        <div className="description">
                          <Code text={SAMPLE_XPATH} isWithCopy={true} />
                        </div>
                      </HelpWrapper>
                    }
                    type="info"
                    showIcon
                    className="help"
                  />
                </Form.Item>
              </Fragment>
            )}
          </Fragment>
        )}

        {activeTab === TAB.SETTING && (
          <CommonSetting
            hideCondition={true}
            hideTelegramCheckbox={true}
            hideMaxConcurrency={true}
          />
        )}

        {activeTab === TAB.SKIP && (
          <SkipSetting form={form} setIsSkip={setIsSkip} isSkip={isSkip} />
        )}
      </Form>

      <Row justify="end">
        <Button
          onClick={onCloseModal}
          style={{ marginRight: "var(--margin-right)" }}
        >
          {translate("cancel")}
        </Button>
        <Button onClick={onSubmit} type="primary">
          {translate("button.update")}
        </Button>
      </Row>
    </Wrapper>
  );
};

export default CheckElementExist;
