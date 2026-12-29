import { Fragment } from "react";
import { Alert, Form, Input, Row, Col, Select, FormInstance } from "antd";
import SwitchCard from "@/component/SwitchCard";
import { useTranslation } from "@/hook";
import { COMPARISION_EXPRESSION } from "@/electron/constant";
import { Wrapper } from "./style";
import { FormLabelWrapper } from "@/component/Workflow/ModalNodeConfig/common/sharedStyle";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";

const listCondition = (translate: (key: string) => string) => [
  { value: COMPARISION_EXPRESSION.LARGER, label: translate("isGreaterThan") },
  { value: COMPARISION_EXPRESSION.SMALLER, label: translate("isLessThan") },
  { value: COMPARISION_EXPRESSION.EQUAL, label: translate("isEqual") },
  { value: COMPARISION_EXPRESSION.NOT_EQUAL, label: translate("isNotEqual") },
];

type IProps = {
  form: FormInstance;
  setIsSkip: (value: boolean) => void;
  isSkip: boolean;
};

const SkipSetting = (props: IProps) => {
  const { form, setIsSkip, isSkip } = props;
  const { translate } = useTranslation();

  return (
    <Wrapper>
      <Alert
        title={
          <span>
            {translate("workflow.skipHelperIf")} <strong>true</strong>
            {translate("workflow.skipHelperTrue")} <strong>false</strong>
            {translate("workflow.skipHelperFalse")}
          </span>
        }
        type="info"
        showIcon
      />

      <SwitchCard
        name="isSkip"
        title={translate("workflow.skipThisNode")}
        description={translate("workflow.skipDescription")}
        isChecked={isSkip}
        onChange={setIsSkip}
      >
        {isSkip && (
          <Fragment>
            <Form.Item
              label={
                <FormLabelWrapper>
                  <span className="text">{translate("workflow.skipIf")}:</span>
                  <WorkflowVariable form={form} fieldName="leftSide" />
                </FormLabelWrapper>
              }
              name="leftSide"
              rules={[
                {
                  required: true,
                  message: translate("form.requiredField"),
                },
              ]}
            >
              <Input
                placeholder={translate("workflow.egSkipVariable")}
                className="custom-input"
                size="large"
              />
            </Form.Item>

            <Row gutter={16}>
              <Col span={10}>
                <Form.Item
                  label={`${translate("workflow.condition")}:`}
                  name="condition"
                  rules={[
                    {
                      required: true,
                      message: translate("form.requiredField"),
                    },
                  ]}
                >
                  <Select
                    className="custom-select"
                    placeholder={translate("workflow.selectCondition")}
                    size="large"
                    options={listCondition(translate)?.map(
                      (condition: any) => ({
                        value: condition?.value,
                        label: condition?.label,
                      }),
                    )}
                  />
                </Form.Item>
              </Col>

              <Col span={14}>
                <Form.Item
                  label={
                    <FormLabelWrapper>
                      <span className="text">
                        {translate("workflow.value")}:
                      </span>
                      <WorkflowVariable form={form} fieldName="rightSide" />
                    </FormLabelWrapper>
                  }
                  name="rightSide"
                >
                  <Input
                    placeholder={translate("workflow.egSkipValue")}
                    className="custom-input"
                    size="large"
                  />
                </Form.Item>
              </Col>
            </Row>
          </Fragment>
        )}
      </SwitchCard>
    </Wrapper>
  );
};

export default SkipSetting;
