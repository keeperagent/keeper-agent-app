import { ReactNode } from "react";
import { Wrapper } from "./style";

type IProps = {
  title: ReactNode;
  description: string;
  children: ReactNode;
  // shown on the right of the title, for example a status
  extra?: ReactNode;
};

const SettingGroup = (props: IProps) => {
  const { title, description, children, extra } = props;

  return (
    <Wrapper>
      <div className="group-header">
        <div className="heading">
          <div className="group-title">{title}</div>
          <div className="group-description">{description}</div>
        </div>

        {extra}
      </div>

      {children}
    </Wrapper>
  );
};

export default SettingGroup;
