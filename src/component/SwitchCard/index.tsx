import { ReactNode } from "react";
import SwitchRow from "@/component/SwitchRow";
import { Wrapper } from "./style";

type IProps = {
  // the field in the form
  name: string;
  title: string;
  description: string;
  onChange?: (isChecked: boolean) => void;
  // only when the value is not in the form, for example it is in a state
  isChecked?: boolean;
  // more fields below the switch, for example when it is on
  children?: ReactNode;
};

// a switch in its own card, it turns purple when the switch is on
const SwitchCard = (props: IProps) => {
  const { name, title, description, onChange, isChecked, children } = props;

  return (
    <Wrapper>
      <SwitchRow
        name={name}
        title={title}
        description={description}
        onChange={onChange}
        isChecked={isChecked}
      />

      {children && <div className="body">{children}</div>}
    </Wrapper>
  );
};

export default SwitchCard;
