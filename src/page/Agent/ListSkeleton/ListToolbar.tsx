import { useMemo } from "react";
import { Button, Select } from "antd";
import { SearchInput } from "@/component/Input";
import { SORT_ORDER } from "@/electron/constant";
import { ISorter } from "@/electron/type";
import { useTranslation } from "@/hook/useTranslation";

type IProps = {
  searchText?: string;
  sortField?: Partial<ISorter>;
  addText: string;
  isAddHidden?: boolean;
  onSearch?: (value: string) => void;
  onChangeSortField?: (value: string) => void;
  onChangeSortOrder?: (value: string) => void;
  onAdd?: () => void;
};

const ListToolbar = (props: IProps) => {
  const {
    searchText,
    sortField,
    addText,
    isAddHidden,
    onSearch,
    onChangeSortField,
    onChangeSortOrder,
    onAdd,
  } = props;
  const { translate } = useTranslation();

  const listSortField = useMemo(
    () => [
      { label: translate("name"), value: "name" },
      { label: translate("description"), value: "description" },
      { label: translate("agent.activeStatus"), value: "isEnabled" },
      { label: translate("createdAt"), value: "createAt" },
      { label: translate("updatedAt"), value: "updateAt" },
    ],
    [translate],
  );
  const listSortOrder = useMemo(
    () => [
      { label: translate("ascending"), value: SORT_ORDER.ASC },
      { label: translate("descending"), value: SORT_ORDER.DESC },
    ],
    [translate],
  );

  return (
    <div className="actions">
      <SearchInput
        placeholder={translate("button.search")}
        value={searchText || ""}
        onChange={onSearch}
        style={{ width: "30rem" }}
      />

      <Select
        className="custom-select"
        placeholder={translate("sortBy")}
        allowClear
        size="large"
        options={listSortField}
        style={{ width: "15rem" }}
        value={sortField?.field || null}
        onChange={onChangeSortField}
      />

      <Select
        className="custom-select"
        placeholder={translate("sortOrder")}
        allowClear
        size="large"
        options={listSortOrder}
        style={{ width: "15rem" }}
        value={sortField?.order || null}
        onChange={onChangeSortOrder}
      />

      {!isAddHidden && (
        <Button type="primary" onClick={onAdd} className="btn-add">
          {addText}
        </Button>
      )}
    </div>
  );
};

export default ListToolbar;
