import { Form, Switch } from "antd";
import { Wrapper } from "./style";

type IProps = {
  // the field in the form
  name: string;
  title: string;
  description: string;
  onChange?: (isChecked: boolean) => void;
  // only when the value is not in the form, for example it is in a state
  isChecked?: boolean;
  isDisabled?: boolean;
  // a field of this switch shows right under it, so the space between them is smaller
  hasFieldBelow?: boolean;
};

const SwitchRow = (props: IProps) => {
  const {
    name,
    title,
    description,
    onChange,
    isChecked,
    isDisabled,
    hasFieldBelow,
  } = props;

  return (
    <Wrapper htmlFor={name} $hasFieldBelow={hasFieldBelow}>
      <span className="text">
        <span className="title">{title}</span>
        <span className="description">{description}</span>
      </span>

      {isChecked === undefined ? (
        <Form.Item name={name} valuePropName="checked" noStyle>
          <Switch size="small" onChange={onChange} disabled={isDisabled} />
        </Form.Item>
      ) : (
        <Switch
          id={name}
          size="small"
          checked={isChecked}
          onChange={onChange}
          disabled={isDisabled}
        />
      )}
    </Wrapper>
  );
};

export default SwitchRow;
