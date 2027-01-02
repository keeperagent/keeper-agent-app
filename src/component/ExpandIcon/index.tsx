import { MouseEvent } from "react";
import { DownArrowIcon } from "@/component/Icon";
import { ExpandIconWrapper } from "./style";

type IProps = {
  expanded: boolean;
  onClick: (event: MouseEvent<HTMLElement>) => void;
};

const ExpandIcon = ({ expanded, onClick }: IProps) => (
  <ExpandIconWrapper className={expanded ? "expanded" : ""} onClick={onClick}>
    <DownArrowIcon />
  </ExpandIconWrapper>
);

export default ExpandIcon;
