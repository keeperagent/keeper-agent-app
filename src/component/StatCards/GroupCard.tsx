import _ from "lodash";
import { Popover } from "antd";
import { AnimatedNumber } from "@/component";
import { IGroupTotal } from "@/electron/type";
import { useTranslation } from "@/hook";
import { StatList } from "./style";
import { formatPercent } from "./util";

const LIST_GROUP_COLOR = [
  "#6c5ce7",
  "#3fb68b",
  "#e0a030",
  "#4da2ff",
  "#e0607e",
  "#2bb8c4",
  "#a3b83c",
  "#c678dd",
];

type IProps = {
  label: string;
  listGroup: IGroupTotal[];
  detail: string;
};

const GroupCard = (props: IProps) => {
  const { label, listGroup, detail } = props;
  const { translate } = useTranslation();

  const listSorted = _.orderBy(
    listGroup.filter((group) => group.total > 0),
    ["total"],
    ["desc"],
  );
  const total = _.sumBy(listSorted, "total");

  // 20 groups: show the 8 biggest and "12 others"
  const listShown = listSorted.slice(0, LIST_GROUP_COLOR.length);
  const otherCount = listSorted.length - listShown.length;
  const otherTotal = total - _.sumBy(listShown, "total");

  const renderGroupList = () => (
    <StatList>
      {listShown.map((group, index) => (
        <div key={group.id} className="row">
          <span
            className="dot"
            style={{ backgroundColor: LIST_GROUP_COLOR[index] }}
          />
          <span className="name" title={group.name}>
            {group.name}
          </span>
          <span>{group.total.toLocaleString()}</span>
          <span className="percent">{formatPercent(group.total / total)}</span>
        </div>
      ))}

      {otherCount > 0 && (
        <div className="row">
          <span className="dot other" />
          <span className="name">
            {otherCount} {translate("groupStats.others")}
          </span>
          <span>{otherTotal.toLocaleString()}</span>
          <span className="percent">{formatPercent(otherTotal / total)}</span>
        </div>
      )}
    </StatList>
  );

  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className="value">
        <AnimatedNumber value={total} />
        {total > 0 && (
          <div className="ratio">
            {listShown.map((group, index) => (
              <span
                key={group.id}
                style={{
                  flexGrow: group.total,
                  backgroundColor: LIST_GROUP_COLOR[index],
                }}
              />
            ))}
            {otherCount > 0 && (
              <span className="idle" style={{ flexGrow: otherTotal }} />
            )}
          </div>
        )}
      </div>

      {total > 0 && (
        <Popover content={renderGroupList()} placement="bottomLeft">
          <div className="detail" tabIndex={0}>
            {detail}
          </div>
        </Popover>
      )}
    </div>
  );
};

export default GroupCard;
