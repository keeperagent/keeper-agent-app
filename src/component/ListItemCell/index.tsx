import { MouseEvent } from "react";
import { Badge, Dropdown, Tooltip } from "antd";
import { useNavigate } from "react-router-dom";
import { EMPTY_STRING } from "@/config/constant";
import { useTranslation } from "@/hook";
import { OptionWrapper, Wrapper } from "./style";

export type IListItem = {
  key: string | number;
  name?: string;
  description?: string;
  isRunning?: boolean;
  link?: string; // page to open on click
  onClick?: () => void; // use it instead of link when a click does more than open a page
};

type IProps = {
  listItem: IListItem[];
};

// text cut by "…" shows all of it in the browser tooltip, text that fits shows nothing
export const onShowFullText = (event: MouseEvent<HTMLElement>) => {
  const element = event.currentTarget;
  const isCut = element.scrollWidth > element.clientWidth;
  element.title = isCut ? element.textContent || "" : "";
};

/**
 * Table cell for a list: first name and how many more, e.g. "Keeper batch 2 +1".
 * Hover shows all items. One item has no hover list, its name is already in the cell.
 */
const ListItemCell = (props: IProps) => {
  const { listItem } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const [firstItem] = listItem;

  if (!firstItem) {
    return <Wrapper className="empty">{EMPTY_STRING}</Wrapper>;
  }

  const onOpenItem = (item: IListItem) => {
    if (item.onClick) {
      item.onClick();
    } else if (item.link) {
      navigate(item.link);
    }
  };

  const otherCount = listItem.length - 1;
  const cell = (
    <Wrapper>
      <span
        className="item-name"
        onClick={() => onOpenItem(firstItem)}
        onMouseEnter={otherCount === 0 ? onShowFullText : undefined}
      >
        {firstItem.name || EMPTY_STRING}
      </span>
      {otherCount > 0 && <span className="more">+{otherCount}</span>}
    </Wrapper>
  );

  if (otherCount === 0) {
    return cell;
  }

  const items = listItem.map((item, index) => ({
    key: item.key,
    onClick: () => onOpenItem(item),
    label: (
      <OptionWrapper>
        <div className="name">
          {index + 1}. {item.name}
          {item.isRunning && (
            <Tooltip title={translate("running")}>
              <Badge status="success" style={{ marginLeft: "1rem" }} />
            </Tooltip>
          )}
        </div>
        <div className="description">{item.description || EMPTY_STRING}</div>
      </OptionWrapper>
    ),
  }));

  return (
    <Dropdown menu={{ items }} placement="bottomLeft">
      {cell}
    </Dropdown>
  );
};

export default ListItemCell;
