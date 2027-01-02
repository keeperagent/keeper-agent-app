import { Form, FormInstance, Popover, Select } from "antd";
import { useOpenExternalLink, useTranslation } from "@/hook";
import { ArrowUpRightIcon } from "@/component/Icon";
import { ChainLabel, ContractWrapper, EndpointWrapper } from "./style";

export type IChainOption = {
  value: string | number;
  chainId: number;
  chainName: string;
  logo: string;
};

type IProps = {
  form: FormInstance;
  fieldName: string;
  listChain: IChainOption[];
  contractName: string;
  mapContract: Map<any, string>;
  mapContractUrl: Map<any, string>;
};

const ChainField = (props: IProps) => {
  const { form, fieldName, listChain } = props;
  const { contractName, mapContract, mapContractUrl } = props;
  const { translate } = useTranslation();
  const { openExternalLink } = useOpenExternalLink();
  const chain = Form.useWatch(fieldName, form);

  const onOpenContract = () => {
    openExternalLink(mapContractUrl.get(chain) || "");
  };

  const contractContent = (
    <ContractWrapper>
      <div>
        {translate("workflow.swapVia")} <strong>{contractName}</strong>
      </div>
      <div className="address">{mapContract.get(chain)?.toLowerCase()}</div>
    </ContractWrapper>
  );

  const label = (
    <ChainLabel>
      <span>{translate("agent.chain")}</span>
      <Popover content={contractContent}>
        <button type="button" onClick={onOpenContract}>
          {translate("workflow.contract")}
          <ArrowUpRightIcon color="currentColor" />
        </button>
      </Popover>
    </ChainLabel>
  );

  return (
    <Form.Item
      label={label}
      name={fieldName}
      required={false}
      rules={[{ required: true, message: translate("form.requiredField") }]}
    >
      <Select
        placeholder={translate("workflow.selectChain")}
        size="large"
        className="custom-select"
        showSearch={{ optionFilterProp: "chainName" }}
        options={listChain}
        labelRender={(option) => {
          const selectedChain = listChain.find(
            (item) => item.value === option?.value,
          );
          return (
            <EndpointWrapper>
              <img src={selectedChain?.logo} alt="" />
              <span className="name">{selectedChain?.chainName}</span>
            </EndpointWrapper>
          );
        }}
        optionRender={(option) => (
          <EndpointWrapper>
            <img src={option?.data?.logo} alt="" />
            <div>
              <div className="name">{option?.data?.chainName}</div>
              <div className="description">
                Chain ID: {option?.data?.chainId}
              </div>
            </div>
          </EndpointWrapper>
        )}
      />
    </Form.Item>
  );
};

export default ChainField;
