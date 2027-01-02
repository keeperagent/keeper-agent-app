import { useEffect, useState } from "react";
import { Form, Input, Select, Tooltip } from "antd";
import CodeEditor from "@/component/CodeEditor";
import SectionCard from "@/component/SectionCard";
import { IKeyValue, IHttpRequestNodeConfig } from "@/electron/type";
import { DEFAULT_TIMEOUT, NODE_ACTION } from "@/electron/simulator/constant";
import { HTTP_METHOD, NODE_STATUS } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { QuestionIcon } from "@/component/Icon";
import { TAB } from "@/component/Workflow/ModalNodeConfig/common/util";
import WorkflowVariable from "@/component/Workflow/WorkflowVariable";
import FormLayout from "@/component/Workflow/ModalNodeConfig/onchain/OnchainForm/FormLayout";
import ResultVariableField from "@/component/Workflow/ModalNodeConfig/onchain/OnchainForm/ResultVariableField";
import { RowPanel } from "@/component/Workflow/ModalNodeConfig/onchain/OnchainForm/style";
import { ListKeyValue } from "./ListKeyValue";
import { RequestWrapper, CodeLabel, HintText, HelpIcon } from "./style";

const defaultHeaders: IKeyValue[] = [
  {
    key: "Accept",
    value: "application/json",
  },
  {
    key: "User-Agent",
    value:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
  },
];
const defaultCode = "return API_RESPONSE;";

type Props = {
  onCloseModal: () => any;
  onSaveNodeConfig: (config: IHttpRequestNodeConfig) => void;
  config: IHttpRequestNodeConfig;
  isModalOpen: boolean;
};

const ROW = {
  PARAMS: "params",
  HEADERS: "headers",
  BODY: "body",
  EXTRACT: "extract",
  ADVANCED: "advanced",
};
const LIST_METHOD = [
  { value: HTTP_METHOD.GET, color: "var(--color-success)" },
  { value: HTTP_METHOD.POST, color: "var(--color-brown)" },
  { value: HTTP_METHOD.PUT, color: "var(--color-blue)" },
  { value: HTTP_METHOD.DELETE, color: "var(--color-error)" },
];
// a variable can be the start of the URL, example: "{{API_HOST}}/price"
const URL_PATTERN = /^\s*(https?:\/\/|\{\{)/i;

// a variable counts as a number, example: {"amount": {{AMOUNT}}} is valid
const isJsonBody = (requestBody: string): boolean => {
  try {
    JSON.parse(requestBody.replace(/\{\{[^{}]+\}\}/g, "0"));
    return true;
  } catch {
    return false;
  }
};

const getSummary = (method: string, url: string): string => {
  try {
    return `${method} ${new URL(url).host}`;
  } catch {
    return method;
  }
};

const HttpRequest = (props: Props) => {
  const { translate } = useTranslation();
  const { onCloseModal, onSaveNodeConfig, config, isModalOpen } = props;

  const [activeTab, setActiveTab] = useState(TAB.DETAIL);
  const [isSkip, setIsSkip] = useState(false);
  const [form] = Form.useForm();
  const [headers, setHeaders] = useState<IKeyValue[]>([]);
  const [params, setParams] = useState<IKeyValue[]>([]);
  const [requestBody, setRequestBody] = useState("");
  const [extractResponseCode, setExtractResponseCode] = useState("");
  const [listOpenRow, setListOpenRow] = useState<string[]>([]);

  useEffect(() => {
    form.setFieldsValue({
      name: config?.name,
      variable: config?.variable || "API_RESPONSE",
      url: config?.url,
      method: config?.method || HTTP_METHOD.GET,
      sleep: config?.sleep,
      onSuccess: config?.onSuccess || NODE_ACTION.CONTINUE_RUN,
      onError: config?.onError || NODE_ACTION.PAUSE_THREAD,
      timeout: config?.timeout || DEFAULT_TIMEOUT / 1000,
      leftSide: config?.skipSetting?.leftSide,
      condition: config?.skipSetting?.condition,
      rightSide: config?.skipSetting?.rightSide,
      alertTelegramWhenError: config?.alertTelegramWhenError,
      retry: config?.retry || 0,
      maxConcurrency: config?.maxConcurrency || 0,
    });
    setActiveTab(TAB.DETAIL);
    setIsSkip(Boolean(config?.skipSetting?.isSkip));
    if (!config?.variable) {
      setHeaders(defaultHeaders);
    } else {
      setHeaders(config?.headers || []);
    }
    setParams(config?.params || []);
    setRequestBody(config?.requestBody || "");
    setExtractResponseCode(config?.extractResponseCode || defaultCode);
    setListOpenRow([]);
  }, [isModalOpen, config, form]);

  const onSubmit = async () => {
    try {
      const {
        variable,
        url,
        method,
        sleep,
        name,
        onSuccess,
        timeout,
        onError,
        leftSide,
        condition,
        rightSide,
        alertTelegramWhenError,
        retry,
        maxConcurrency,
      } = await form?.validateFields([
        "variable",
        "url",
        "method",
        "sleep",
        "name",
        "timeout",
        "onSuccess",
        "onError",
        "leftSide",
        "condition",
        "rightSide",
        "alertTelegramWhenError",
        "retry",
        "maxConcurrency",
      ]);
      onSaveNodeConfig({
        variable,
        url,
        method,
        headers,
        params,
        requestBody,
        extractResponseCode,
        sleep,
        name,
        timeout,
        status: NODE_STATUS.RUN,
        onError,
        onSuccess,
        skipSetting: {
          leftSide,
          rightSide,
          condition,
          isSkip,
        },
        alertTelegramWhenError,
        retry,
        maxConcurrency,
      });
      onCloseModal();
    } catch {}
  };

  const method = Form.useWatch("method", { form, preserve: true });
  const url = Form.useWatch("url", { form, preserve: true });
  const variable = Form.useWatch("variable", { form, preserve: true });
  const hasBody = method === HTTP_METHOD.POST || method === HTTP_METHOD.PUT;

  const onSubmitFailed = (error: { errorFields: { name: any[] }[] }) => {
    const listErrorField = error.errorFields.map((field) => field.name[0]);
    if (listErrorField.includes("variable")) {
      setListOpenRow([...listOpenRow, ROW.ADVANCED]);
    }
  };

  const getRowProps = (row: string) => ({
    isOpen: listOpenRow.includes(row),
    setOpen: (isOpen: boolean) => {
      const listOtherRow = listOpenRow.filter((openRow) => openRow !== row);
      setListOpenRow(isOpen ? [...listOtherRow, row] : listOtherRow);
    },
  });

  const getCountSummary = (listKeyValue: IKeyValue[]): string => {
    const total = listKeyValue.filter((keyValue) => keyValue?.key).length;
    return total > 0 ? String(total) : translate("workflow.none");
  };

  const getBodySummary = (): string => {
    if (!requestBody.trim()) {
      return translate("workflow.none");
    }
    return isJsonBody(requestBody) ? "JSON" : "Text";
  };

  const getExtractSummary = (): string => {
    const code = extractResponseCode.trim();
    if (!code || code === defaultCode) {
      return translate("workflow.none");
    }
    return translate("workflow.custom");
  };

  const requiredRule = {
    required: true,
    message: translate("form.requiredField"),
  };

  return (
    <FormLayout
      form={form}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      isSkip={isSkip}
      setIsSkip={setIsSkip}
      summary={getSummary(method || "", url || "")}
      focusField="url"
      onSubmit={onSubmit}
      onSubmitFailed={onSubmitFailed}
      onCloseModal={onCloseModal}
    >
      <RequestWrapper>
        <Form.Item
          label={translate("workflow.httpMethod")}
          name="method"
          required={false}
          rules={[requiredRule]}
        >
          <Select
            className="custom-select"
            size="large"
            options={LIST_METHOD.map(({ value, color }) => ({
              value,
              label: <span style={{ color, fontWeight: 500 }}>{value}</span>,
            }))}
          />
        </Form.Item>

        <Form.Item
          label="URL"
          name="url"
          required={false}
          rules={[
            requiredRule,
            { pattern: URL_PATTERN, message: translate("workflow.invalidUrl") },
          ]}
        >
          <Input
            placeholder="https://"
            className="custom-input"
            size="large"
            suffix={
              <WorkflowVariable form={form} fieldName="url" isAppend hideText />
            }
          />
        </Form.Item>
      </RequestWrapper>

      <RowPanel>
        <SectionCard
          {...getRowProps(ROW.PARAMS)}
          title="Query params"
          summary={getCountSummary(params)}
        >
          <ListKeyValue listKeyValue={params} setListKeyValue={setParams} />
        </SectionCard>

        <SectionCard
          {...getRowProps(ROW.HEADERS)}
          title="Headers"
          summary={getCountSummary(headers)}
        >
          <ListKeyValue listKeyValue={headers} setListKeyValue={setHeaders} />
        </SectionCard>

        {hasBody && (
          <SectionCard
            {...getRowProps(ROW.BODY)}
            title="Body"
            summary={getBodySummary()}
          >
            <CodeLabel>
              <span className="text">JSON request body:</span>
              <WorkflowVariable />
            </CodeLabel>
            <CodeEditor
              height="20rem"
              language="json"
              className="code-editor"
              fontSize={13}
              value={requestBody}
              onChange={(value?: string) => setRequestBody(value || "")}
            />
            {requestBody.trim() && !isJsonBody(requestBody) && (
              <HintText>{translate("workflow.bodyNotJson")}</HintText>
            )}
          </SectionCard>
        )}

        <SectionCard
          {...getRowProps(ROW.EXTRACT)}
          title="Extract response"
          summary={getExtractSummary()}
        >
          <CodeLabel>
            <span className="text">
              {translate("workflow.jsCodeToExtractResponse")}:
            </span>
            <WorkflowVariable useJavascriptVariable={true} />
            <Tooltip
              title={translate("workflow.jsCodeToAnalyzeVariableHelper")}
              placement="top"
            >
              <HelpIcon>
                <QuestionIcon />
              </HelpIcon>
            </Tooltip>
          </CodeLabel>
          <CodeEditor
            height="20rem"
            language="javascript"
            className="code-editor"
            fontSize={13}
            value={extractResponseCode}
            onChange={(value?: string) => setExtractResponseCode(value || "")}
          />
        </SectionCard>

        <SectionCard
          {...getRowProps(ROW.ADVANCED)}
          title={translate("workflow.advanced")}
          summary={variable || ""}
        >
          <ResultVariableField />
        </SectionCard>
      </RowPanel>
    </FormLayout>
  );
};

export default HttpRequest;
