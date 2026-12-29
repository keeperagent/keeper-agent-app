import { useEffect } from "react";
import { Form, Select } from "antd";
import { useGetListWorkflowGroup, useTranslation } from "@/hook";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

const PAGE_SIZE = 1000;

const GroupField = () => {
  const { translate } = useTranslation();
  const { getListWorkflowGroup } = useGetListWorkflowGroup();
  const listWorkflowGroup = useSelector(
    (state: RootState) => state?.WorkflowGroup?.listWorkflowGroup,
  );

  useEffect(() => {
    getListWorkflowGroup({
      page: 1,
      pageSize: PAGE_SIZE,
    });
  }, []);

  return (
    <Form.Item label={`${translate("workflow.workflowGroup")}:`} name="groupId">
      <Select
        className="custom-select"
        placeholder={translate("workflow.selectWorkflowGroup")}
        allowClear
        size="large"
        options={listWorkflowGroup?.map((group) => ({
          label: group?.name,
          value: group?.id,
        }))}
      />
    </Form.Item>
  );
};

export default GroupField;
