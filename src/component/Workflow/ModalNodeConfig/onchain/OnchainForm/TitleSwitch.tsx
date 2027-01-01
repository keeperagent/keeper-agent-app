import { Form, Switch, Tooltip } from "antd";

type IProps = {
  name: string;
  label: string;
  tooltip: string;
  onChange?: (isChecked: boolean) => void;
};

const TitleSwitch = (props: IProps) => {
  const { name, label, tooltip, onChange } = props;

  return (
    <Tooltip title={tooltip}>
      <label className="title-switch" htmlFor={name}>
        {label}
        <Form.Item name={name} valuePropName="checked" noStyle>
          <Switch size="small" onChange={onChange} />
        </Form.Item>
      </label>
    </Tooltip>
  );
};

export default TitleSwitch;
