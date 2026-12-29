import { Button } from "antd";
import { useTranslation } from "@/hook";
import { Wrapper } from "./style";

type IProps = {
  // what the user picked, in one line. Empty when nothing is picked yet
  summary: string;
  isUpdate: boolean;
  loading: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onSubmit: () => void;
};

// footer of the side panels that create or edit something
const PanelFooter = (props: IProps) => {
  const { summary, isUpdate, loading, disabled, onCancel, onSubmit } = props;
  const { translate } = useTranslation();

  return (
    <Wrapper>
      <div className="summary">{summary}</div>
      <div className="list-button">
        <Button onClick={onCancel}>{translate("cancel")}</Button>
        <Button
          type="primary"
          onClick={onSubmit}
          loading={loading}
          disabled={disabled}
        >
          {isUpdate
            ? translate("button.update")
            : translate("button.createNew")}
        </Button>
      </div>
    </Wrapper>
  );
};

export default PanelFooter;
