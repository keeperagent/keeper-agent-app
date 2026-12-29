import { useEffect } from "react";
import { Form, InputNumber, Select } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  useTranslation,
  useGetScreenSize,
  useGetListStaticProxyGroup,
} from "@/hook";
import { IStaticProxyGroup } from "@/electron/type";
import { EMPTY_STRING } from "@/config/constant";
import { USER_AGENT_CATEGORY } from "@/electron/constant";
import { TagOption } from "@/component";
import SectionCard from "@/component/SectionCard";
import SwitchRow from "@/component/SwitchRow";
import { FieldRow, OptionRow } from "../style";
import { getOptionStyle } from "../util";
import { OptionWrapper } from "./style";

let searchStaticProxyGroupTimeOut: any = null;
const { Option } = Select;

type IProps = {
  listStaticProxyGroup: IStaticProxyGroup[];
  isUseProxy: boolean;
  setIsUseProxy: (payload: boolean) => void;
  isUseRandomUserAgent: boolean;
  setIsUseRandomUserAgent: (payload: boolean) => void;
  isFullScreen: boolean;
  setFullScreen: (payload: boolean) => void;
  isOpen: boolean;
  setOpen: (payload: boolean) => void;
};

const BrowserForm = (props: IProps) => {
  const {
    listStaticProxyGroup,
    isUseProxy,
    setIsUseProxy,
    isUseRandomUserAgent,
    setIsUseRandomUserAgent,
    isFullScreen,
    setFullScreen,
    isOpen,
    setOpen,
  } = props;
  const { translate } = useTranslation();
  const isSaveProfile = Form.useWatch("isSaveProfile");
  const windowWidth = Form.useWatch("windowWidth") || 0;
  const windowHeight = Form.useWatch("windowHeight") || 0;
  const { getScreenSize } = useGetScreenSize();
  const { getListStaticProxyGroup, loading: staticProxyGroupLoading } =
    useGetListStaticProxyGroup();

  useEffect(() => {
    getScreenSize();
    getListStaticProxyGroup({ page: 1, pageSize: 1000 });
  }, []);

  const onSearchStaticProxyGroup = (text: string) => {
    if (searchStaticProxyGroupTimeOut) {
      clearTimeout(searchStaticProxyGroupTimeOut);
    }
    searchStaticProxyGroupTimeOut = setTimeout(() => {
      getListStaticProxyGroup({ page: 1, pageSize: 1000, searchText: text });
    }, 200);
  };

  // Example: "Fullscreen · proxy · random User Agent"
  const getSummary = () => {
    const listText = [
      isFullScreen
        ? translate("campaign.fullScreen")
        : `${windowWidth} × ${windowHeight} px`,
    ];

    if (isUseProxy) {
      listText.push(translate("campaign.proxyUnit"));
    }
    if (isUseRandomUserAgent) {
      listText.push(translate("campaign.randomUserAgentUnit"));
    }
    // saving is the default, so only say it when it is off
    if (isSaveProfile === false) {
      listText.push(translate("campaign.profileNotSaved"));
    }

    return listText.join(" · ");
  };

  return (
    <SectionCard
      title={translate("campaign.browser")}
      description={translate("campaign.browserDescription")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <OptionRow>
        <TagOption
          content={translate("campaign.fullScreen")}
          checked={isFullScreen}
          onClick={() => setFullScreen(true)}
          style={getOptionStyle(isFullScreen)}
        />

        <TagOption
          content={translate("campaign.customScreenSize")}
          checked={!isFullScreen}
          onClick={() => setFullScreen(false)}
          style={getOptionStyle(!isFullScreen)}
        />
      </OptionRow>

      {!isFullScreen && (
        <FieldRow $totalColumn={2}>
          <Form.Item
            label={`${translate("campaign.windowWidth")}:`}
            name="windowWidth"
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <InputNumber
              placeholder={translate("campaign.windowWidthPlaceholder")}
              className="custom-input"
              size="large"
              style={{ width: "100%" }}
              min={1}
            />
          </Form.Item>

          <Form.Item
            label={`${translate("campaign.windowHeight")}:`}
            name="windowHeight"
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <InputNumber
              placeholder={translate("campaign.windowHeightPlaceholder")}
              className="custom-input"
              size="large"
              style={{ width: "100%" }}
              min={1}
            />
          </Form.Item>
        </FieldRow>
      )}

      <SwitchRow
        name="isSaveProfile"
        title={translate("campaign.saveProfileFolder")}
        description={translate("campaign.saveProfileHelp")}
      />

      <SwitchRow
        name="isUseProxy"
        title={translate("campaign.useProxy")}
        description={translate("campaign.useProxyHelp")}
        onChange={setIsUseProxy}
        hasFieldBelow={isUseProxy}
      />

      {isUseProxy && (
        <Form.Item
          name="proxyGroupId"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Select
            placeholder={translate("workflow.staticProxyGroupPlaceholder")}
            size="large"
            className="custom-select"
            showSearch
            onSearch={onSearchStaticProxyGroup}
            filterOption={false}
            loading={staticProxyGroupLoading}
            optionLabelProp="label"
          >
            {listStaticProxyGroup?.map((group: IStaticProxyGroup) => (
              <Option key={group?.id} value={group?.id} label={group?.name}>
                <OptionWrapper>
                  <div className="name">{group?.name || EMPTY_STRING}</div>
                  <div className="description">
                    {group?.note || EMPTY_STRING}
                  </div>
                </OptionWrapper>
              </Option>
            ))}
          </Select>
        </Form.Item>
      )}

      <SwitchRow
        name="isUseRandomUserAgent"
        title={translate("workflow.isUseRandomUserAgent")}
        description={translate("campaign.randomUserAgentHelp")}
        onChange={setIsUseRandomUserAgent}
        hasFieldBelow={isUseRandomUserAgent}
      />

      {isUseRandomUserAgent && (
        <Form.Item
          name="userAgentCategory"
          rules={[
            {
              required: true,
              message: translate("form.requiredField"),
            },
          ]}
        >
          <Select
            placeholder={translate("workflow.userAgentTypePlaceholder")}
            size="large"
            className="custom-select"
          >
            <Option key={USER_AGENT_CATEGORY?.MACOS}>MacOS</Option>
            <Option key={USER_AGENT_CATEGORY?.WINDOW}>Window</Option>
          </Select>
        </Form.Item>
      )}
    </SectionCard>
  );
};

export default connect(
  (state: RootState) => ({
    listStaticProxyGroup: state?.StaticProxyGroup?.listStaticProxyGroup,
  }),
  {},
)(BrowserForm);
