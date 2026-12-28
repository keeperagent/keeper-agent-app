import { useEffect } from "react";
import { connect } from "react-redux";
import _ from "lodash";
import { AnimatedNumber } from "@/component";
import GroupCard from "@/component/StatCards/GroupCard";
import RatioCard from "@/component/StatCards/RatioCard";
import { TabStatsWrapper } from "@/component/StatCards/style";
import { IResourceGroup } from "@/electron/type";
import { useGetResourceStats, useTranslation } from "@/hook";
import { RootState } from "@/redux/store";
import { ColumnList } from "./style";

const REFRESH_TIME_MS = 30_000;

type IProps = {
  listResourceGroup: IResourceGroup[];
};

const ResourceStats = (props: IProps) => {
  const { listResourceGroup } = props;
  const { translate } = useTranslation();
  const { data, getResourceStats } = useGetResourceStats();

  useEffect(() => {
    getResourceStats();
  }, [listResourceGroup]);

  useEffect(() => {
    const timer = setInterval(() => {
      getResourceStats();
    }, REFRESH_TIME_MS);
    return () => clearInterval(timer);
  }, []);

  const listGroup = data?.listGroup || [];
  const totalResource = _.sumBy(listGroup, "total");
  const unusedGroup = data?.unusedGroup || 0;
  const assignedResource = data?.assignedResource || 0;
  const sharedResource = data?.sharedResource || 0;
  const totalColumn = data?.totalColumn || 0;
  const listEncryptedColumn = data?.listEncryptedColumn || [];
  const listEncryptedName = _.uniq(_.map(listEncryptedColumn, "name"));

  const listGroupDetail = [
    `${listGroup.length} ${translate("groupStats.groups")}`,
  ];
  if (unusedGroup > 0) {
    listGroupDetail.push(
      `${unusedGroup} ${translate("resource.stats.notUsed")}`,
    );
  }

  const listColumnDetail = [
    `${translate("groupStats.of")} ${totalColumn} ${translate("resource.stats.columns")}`,
  ];
  if (listEncryptedName.length > 0) {
    listColumnDetail.push(listEncryptedName.join(", "));
  }

  // one block per resource group, e.g. "Gmail accounts": password, recovery email
  const renderColumnList = () => (
    <ColumnList>
      {Object.entries(_.groupBy(listEncryptedColumn, "groupName")).map(
        ([groupName, listColumn]) => (
          <div key={groupName} className="group">
            <div className="heading">
              <span className="name" title={groupName}>
                {groupName}
              </span>
              <span>{listColumn.length}</span>
            </div>
            <div className="columns">
              {listColumn.map((column, index) => (
                <span key={index} className="column" title={column.name}>
                  {column.name}
                </span>
              ))}
            </div>
          </div>
        ),
      )}
    </ColumnList>
  );

  return (
    <TabStatsWrapper>
      <GroupCard
        label={translate("resource.stats.resources")}
        listGroup={listGroup}
        detail={listGroupDetail.join(" · ")}
      />

      <RatioCard
        label={translate("resource.stats.assigned")}
        value={assignedResource}
        total={totalResource}
        detail={`${translate("groupStats.of")} ${totalResource.toLocaleString()} · ${(totalResource - assignedResource).toLocaleString()} ${translate("resource.stats.free")}`}
      />

      <div className="card">
        <div className="label">{translate("resource.stats.shared")}</div>
        <div className="value">
          <AnimatedNumber value={sharedResource} />
        </div>

        {sharedResource > 0 && (
          <div className="detail">
            {translate("resource.stats.mostUsed")}:{" "}
            {data?.maxProfilePerResource} {translate("resource.stats.profiles")}
          </div>
        )}
      </div>

      <RatioCard
        label={translate("resource.stats.encrypted")}
        value={listEncryptedColumn.length}
        total={totalColumn}
        detail={listColumnDetail.join(" · ")}
        popover={listEncryptedColumn.length > 0 ? renderColumnList() : null}
      />
    </TabStatsWrapper>
  );
};

export default connect((state: RootState) => ({
  listResourceGroup: state?.ResourceGroup?.listResourceGroup,
}))(ResourceStats);
