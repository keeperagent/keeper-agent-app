import { Form, Select } from "antd";
import { CHAIN_TYPE } from "@/electron/constant";
import { useTranslation } from "@/hook";
import { getChainConfig } from "@/service/util";
import { EndpointWrapper } from "./style";

type IProps = {
  listChainType?: CHAIN_TYPE[];
  onChange: (chainType: CHAIN_TYPE) => void;
};

const ChainTypeField = (props: IProps) => {
  const { listChainType, onChange } = props;
  const { translate, locale } = useTranslation();

  const listChain = getChainConfig(locale).filter(
    (chain) =>
      !listChainType || listChainType.includes(chain?.key as CHAIN_TYPE),
  );
  const listOption = listChain.map((chain) => ({
    value: chain?.key,
    label: (
      <EndpointWrapper>
        <img src={chain?.image} alt="" />
        <span className="name">{chain?.name}</span>
      </EndpointWrapper>
    ),
  }));

  return (
    <Form.Item
      label={translate("agent.chain")}
      name="chainType"
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <Select
        size="large"
        className="custom-select"
        options={listOption}
        onChange={(value) => onChange(value as CHAIN_TYPE)}
      />
    </Form.Item>
  );
};

export default ChainTypeField;
