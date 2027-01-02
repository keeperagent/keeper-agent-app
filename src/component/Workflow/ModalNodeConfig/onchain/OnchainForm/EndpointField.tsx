import { Form, Select } from "antd";
import { INodeEndpointGroup } from "@/electron/type";
import { useTranslation } from "@/hook";
import { getChainConfig } from "@/service/util";
import { EndpointWrapper } from "./style";

export type IEndpointProps = {
  chainType: string;
  listNodeEndpointGroup: INodeEndpointGroup[];
  isLoading: boolean;
  onSearch: (text: string) => void;
};

const EndpointField = (props: IEndpointProps) => {
  const { chainType, listNodeEndpointGroup, isLoading, onSearch } = props;
  const { translate, locale } = useTranslation();
  const chainImage = getChainConfig(locale).find(
    (chainConfig) => chainConfig.key === chainType,
  )?.image;

  const listOption = listNodeEndpointGroup?.map((group) => ({
    value: group?.id,
    label: group?.name,
    totalNode: group?.totalNodeEndpoint || 0,
  }));

  return (
    <Form.Item
      label={translate("nodeEndpoint.group")}
      name="nodeEndpointGroupId"
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <Select
        placeholder={translate("nodeEndpoint.groupPlaceholder")}
        size="large"
        className="custom-select"
        showSearch={{ filterOption: false, onSearch }}
        loading={isLoading}
        options={listOption}
        labelRender={(option) => (
          <EndpointWrapper>
            <img src={chainImage} alt="" />
            <span className="name">{option?.label}</span>
          </EndpointWrapper>
        )}
        optionRender={(option) => (
          <EndpointWrapper>
            <img src={chainImage} alt="" />
            <div>
              <div className="name">{option?.label}</div>
              <div className="description">
                {translate("nodeProvider.totalNode")}: {option?.data?.totalNode}
              </div>
            </div>
          </EndpointWrapper>
        )}
      />
    </Form.Item>
  );
};

export default EndpointField;
