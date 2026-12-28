import { Popover } from "antd";
import { LockIcon } from "@/component/Icon";
import { onShowFullText } from "@/component/ListItemCell";
import { EMPTY_STRING } from "@/config/constant";
import { ColumnConfig, IResourceGroup } from "@/electron/type";
import { getResourceColumn } from "@/service/tableView";
import { CellWrapper, TagList } from "./style";

const MAX_COLUMN_IN_CELL = 3;

type IProps = {
  resourceGroup: IResourceGroup;
};

const renderTag = (column: ColumnConfig) => (
  <span key={column.dataIndex} className="tag">
    <span className="text" onMouseEnter={onShowFullText}>
      {column.title}
    </span>
    {column.isSecret && <LockIcon />}
  </span>
);

// first 3 column names, e.g. "username, password (lock), 2FA (lock) +2". Hover shows all
const ColumnCell = (props: IProps) => {
  const { resourceGroup } = props;
  const listColumn = getResourceColumn(resourceGroup);
  const otherCount = listColumn.length - MAX_COLUMN_IN_CELL;

  if (listColumn.length === 0) {
    return <CellWrapper className="empty">{EMPTY_STRING}</CellWrapper>;
  }

  const cell = (
    <CellWrapper>
      {listColumn.slice(0, MAX_COLUMN_IN_CELL).map(renderTag)}
      {otherCount > 0 && <span className="more">+{otherCount}</span>}
    </CellWrapper>
  );

  if (otherCount <= 0) {
    return cell;
  }

  return (
    <Popover
      content={<TagList>{listColumn.map(renderTag)}</TagList>}
      placement="bottomLeft"
    >
      {cell}
    </Popover>
  );
};

export default ColumnCell;
