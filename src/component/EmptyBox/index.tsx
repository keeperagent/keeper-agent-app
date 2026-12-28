import { ReactNode } from "react";
import { Button } from "antd";
import { SearchIcon } from "@/component/Icon";
import { useTranslation } from "@/hook/useTranslation";
import { Wrapper } from "./style";

type IProps = {
  icon: ReactNode;
  title: string;
  description: string;
  buttonText: string;
  onAdd: () => void;
  searchText?: string;
};

const EmptyBox = (props: IProps) => {
  const { icon, title, description, buttonText, onAdd, searchText } = props;
  const { translate } = useTranslation();

  if (searchText) {
    return (
      <Wrapper>
        <div className="icon">
          <SearchIcon />
        </div>
        <div className="title">
          {translate("emptyBox.noResult").replace(
            "{searchText}",
            () => searchText,
          )}
        </div>
      </Wrapper>
    );
  }

  return (
    <Wrapper>
      <div className="icon">{icon}</div>
      <div className="title">{title}</div>
      <div className="description">{description}</div>
      <Button type="primary" onClick={onAdd}>
        {buttonText}
      </Button>
    </Wrapper>
  );
};

export default EmptyBox;
