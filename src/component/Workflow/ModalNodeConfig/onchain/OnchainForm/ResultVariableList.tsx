import { Form, Input } from "antd";
import { useTranslation } from "@/hook";
import { IAbiParameter } from "./contractAbi";
import ParameterName from "./ParameterName";
import { formatVariableInput } from "./ResultVariableField";
import { ParameterListWrapper } from "./style";

type IProps = {
  itemName: string;
  listResult: IAbiParameter[];
};

const ResultVariableList = (props: IProps) => {
  const { itemName, listResult } = props;
  const { translate } = useTranslation();

  return (
    <ParameterListWrapper>
      {listResult.map((result, index) => (
        <label className="row result" key={`${itemName}_${index}`}>
          <ParameterName
            parameter={result}
            emptyName={`${translate("workflow.value")} ${index + 1}`}
          />
          <span className="arrow">→</span>

          <Form.Item name={["listVariable", index]} noStyle>
            <Input
              placeholder={translate("workflow.notSaved")}
              className="custom-input"
              onInput={formatVariableInput}
            />
          </Form.Item>
        </label>
      ))}
    </ParameterListWrapper>
  );
};

export default ResultVariableList;
