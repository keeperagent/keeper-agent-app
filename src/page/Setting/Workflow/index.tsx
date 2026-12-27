import { Button, Popconfirm, Table } from "antd";
import { useEffect, useState } from "react";
import { connect } from "react-redux";
import { useTranslation } from "@/hook";
import { useGetListSetting, useDeleteSetting } from "@/hook/setting";
import { ISetting, SETTING_TYPE } from "@/electron/type";
import ModalGlobalVariable from "./ModalGlobalVariable";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import { TotalData } from "@/component";
import { EditIcon } from "@/component/Icon";
import { formatTimeToDate } from "@/service/util";
import { settingSelector } from "@/redux/setting";
import { RootState } from "@/redux/store";
import { Wrapper } from "./style";

interface Props {
  listSetting: ISetting[];
}

const WorkflowSetting = ({ listSetting }: Props) => {
  const { translate } = useTranslation();
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [isModalOpen, setModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ISetting | null>(null);

  const { getListSetting, loading: isLoadLoading } = useGetListSetting();
  const { deleteSetting, loading: isDeleteLoading } = useDeleteSetting({
    onSuccess: () => setSelectedRowKeys([]),
  });

  useEffect(() => {
    getListSetting({
      page: 1,
      pageSize: 1000,
      type: SETTING_TYPE.WORKFLOW_GLOBAL_VARIABLE,
    });
  }, []);

  const onOpenCreate = () => {
    setSelectedItem(null);
    setModalOpen(true);
  };

  const onOpenEdit = (item: ISetting) => {
    setSelectedItem(item);
    setModalOpen(true);
  };

  const onCloseModal = () => {
    setModalOpen(false);
    setTimeout(() => setSelectedItem(null), 300);
  };

  const onDelete = () => {
    deleteSetting(selectedRowKeys);
  };

  const onShowTotal = () => {
    let text = `${listSetting?.length || 0} ${translate("data")}`;
    if (selectedRowKeys.length > 0) {
      text += `. ${selectedRowKeys.length} ${translate("data")} ${translate("selected")}`;
    }
    return <TotalData text={text} />;
  };

  const columns = [
    {
      title: translate("setting.variable"),
      key: "variable",
      width: "35%",
      render: (_: any, record: ISetting) => (
        <div>
          <div>{record.name}</div>
          {record.workflowGlobalVariable?.label && (
            <div className="cell-sub-label">
              {record.workflowGlobalVariable.label}
            </div>
          )}
        </div>
      ),
    },
    {
      title: translate("setting.variableValue"),
      key: "value",
      width: "30%",
      render: (_: any, record: ISetting) =>
        record.workflowGlobalVariable?.value,
    },
    {
      title: translate("createdAt"),
      dataIndex: "createAt",
      width: "23%",
      render: (value: number) => formatTimeToDate(value),
    },
    {
      title: "",
      dataIndex: "action",
      align: "center",
      fixed: "right",
      render: (_: any, record: ISetting) => (
        <IconButtonGroup>
          <IconButton
            title={translate("button.edit")}
            icon={<EditIcon />}
            onClick={() => onOpenEdit(record)}
          />
        </IconButtonGroup>
      ),
    },
  ];

  const dataSource = listSetting?.map((item, index) => ({
    ...item,
    index: index + 1,
  }));

  return (
    <Wrapper>
      <div className="heading">
        <Button type="primary" size="middle" onClick={onOpenCreate}>
          {translate("button.create")}
        </Button>

        <Popconfirm
          title={
            <span style={{ width: "30rem", display: "block" }}>
              {translate("confirmDelete")}
            </span>
          }
          onConfirm={onDelete}
          placement="left"
          disabled={selectedRowKeys.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={isDeleteLoading}
            />
          </span>
        </Popconfirm>
      </div>

      <Table
        rowSelection={{
          selectedRowKeys,
          onChange: (keys: any) => setSelectedRowKeys(keys),
        }}
        rowKey={(record: ISetting) => record?.id!}
        dataSource={dataSource}
        // @ts-ignore
        columns={columns}
        loading={isLoadLoading}
        size="small"
        pagination={{ showTotal: onShowTotal, size: "small" }}
        scroll={{ x: 900, y: "60vh" }}
      />

      <ModalGlobalVariable
        isModalOpen={isModalOpen}
        selectedItem={selectedItem}
        listSetting={listSetting}
        onClose={onCloseModal}
      />
    </Wrapper>
  );
};

const mapStateToProps = (state: RootState) => ({
  listSetting: settingSelector(state).listSetting,
});

export default connect(mapStateToProps)(WorkflowSetting);
