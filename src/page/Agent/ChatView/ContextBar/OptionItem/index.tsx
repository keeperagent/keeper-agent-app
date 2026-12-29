import { CheckOutlined } from "@ant-design/icons";
import { EMPTY_STRING } from "@/config/constant";
import { Wrapper } from "./style";

type IProps = {
  name?: string;
  description?: string;
  logo?: string;
  isActive: boolean;
  isDisabled?: boolean;
  onClick: () => void;
};

const OptionItem = (props: IProps) => {
  const {
    name,
    description,
    logo,
    isActive,
    isDisabled = false,
    onClick,
  } = props;

  return (
    <Wrapper
      $isActive={isActive}
      $isDisabled={isDisabled}
      onClick={isDisabled ? undefined : onClick}
    >
      {logo && <img className="logo" src={logo} alt="" />}

      <div className="text">
        <div className="name">{name || EMPTY_STRING}</div>
        {description && <div className="description">{description}</div>}
      </div>

      {isActive && <CheckOutlined className="check" />}
    </Wrapper>
  );
};

export default OptionItem;
