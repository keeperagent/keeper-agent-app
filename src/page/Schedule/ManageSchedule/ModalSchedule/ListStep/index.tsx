import { Fragment, useEffect } from "react";
import {
  useGetListCampaign,
  useGetListWorkflow,
  useGetListPipeline,
} from "@/hook";
import { IScheduleStep } from "@/electron/type";
import { Wrapper, Connector } from "./style";
import StepEditor from "./StepEditor";

type IProps = {
  onChangeStep: (scheduleStep: IScheduleStep, index: number) => void;
  onAddStep: (afterIndex?: number) => void;
  onRemoveStep: (index: number) => void;
  listStep: IScheduleStep[];
};

const ListStep = (props: IProps) => {
  const { onChangeStep, onAddStep, onRemoveStep, listStep } = props;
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
        <Fragment key={`${scheduleStep?.id}-${index}`}>
          <StepEditor
            index={index}
            scheduleStep={scheduleStep}
            canRemove={index > 0}
            onChangeStep={onChangeStep}
            onAddStep={onAddStep}
            onRemoveStep={onRemoveStep}
          />

          {index < listStep.length - 1 && <Connector />}
        </Fragment>
      ))}
    </Wrapper>
  );
};

export default ListStep;
