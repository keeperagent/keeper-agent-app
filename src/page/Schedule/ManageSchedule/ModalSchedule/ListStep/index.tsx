import { useEffect } from "react";
import { Tooltip } from "antd";
import {
  useGetListCampaign,
  useGetListWorkflow,
  useGetListPipeline,
  useTranslation,
} from "@/hook";
import { PlusIcon } from "@/component/Icon";
import { IScheduleStep } from "@/electron/type";
import { Wrapper } from "./style";
import StepEditor from "./StepEditor";

type IProps = {
  onChangeStep: (scheduleStep: IScheduleStep, index: number) => void;
  onAddStep: () => void;
  onRemoveStep: (index: number) => void;
  listStep: IScheduleStep[];
};

const ListStep = (props: IProps) => {
  const { onChangeStep, onAddStep, onRemoveStep, listStep } = props;
  const { translate } = useTranslation();
  const { getListCampaign } = useGetListCampaign();
  const { getListWorkflow } = useGetListWorkflow();
  const { getListPipeline } = useGetListPipeline();

  useEffect(() => {
    getListCampaign({ page: 1, pageSize: 1000 });
    getListWorkflow({ page: 1, pageSize: 999 });
    getListPipeline({ page: 1, pageSize: 999 });
  }, []);

  return (
    <Wrapper>
      {listStep.map((scheduleStep, index) => (
        <StepEditor
          key={`${scheduleStep?.id}-${index}`}
          index={index}
          scheduleStep={scheduleStep}
          canRemove={index > 0}
          onChangeStep={onChangeStep}
          onRemoveStep={onRemoveStep}
        />
      ))}

      <div className="add">
        <Tooltip title={translate("add")}>
          <div className="icon" onClick={onAddStep}>
            <PlusIcon />
          </div>
        </Tooltip>
      </div>
    </Wrapper>
  );
};

export default ListStep;
