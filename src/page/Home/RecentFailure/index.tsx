import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { EMPTY_STRING } from "@/config/constant";
import { useTranslation } from "@/hook";
import { FailureType, IFailureItem } from "@/electron/type";
import { Wrapper } from "./style";

const TYPE_LABEL_KEY = {
  [FailureType.PIPELINE_FAILED]: "sidebar.pipeline",
  [FailureType.WORKFLOW_FAILED]: "sidebar.workflow",
  [FailureType.AGENT_TASK_FAILED]: "sidebar.agentTask",
};

const getLink = (item: IFailureItem): string => {
  if (item.type === FailureType.AGENT_TASK_FAILED) {
    return "/dashboard/agent-task";
  }
  return `/dashboard/pipeline?mode=HISTORY&executionId=${item.id}`;
};

type IProps = {
  listFailure?: IFailureItem[]; // empty until the first data comes
};

const RecentFailure = (props: IProps) => {
  const { listFailure } = props;
  const { translate } = useTranslation();
  const navigate = useNavigate();

  if (!listFailure?.length) {
    return null;
  }

  return (
    <Wrapper>
      <div className="header">
        <span>{translate("home.failure.title")}</span>
        <span className="count">{listFailure.length}</span>
      </div>

      <div className="list">
        {listFailure.map((item) => (
          <button
            key={`${item.type}-${item.id}`}
            type="button"
            className="row"
            onClick={() => navigate(getLink(item))}
          >
            <span className="name" title={item.name}>
              {item.name}
            </span>

            <span>{translate(TYPE_LABEL_KEY[item.type])}</span>

            <span title={item.campaignName}>
              {item.campaignName || EMPTY_STRING}
            </span>

            <span
              className={item.errorMessage ? "error" : ""}
              title={item.errorMessage}
            >
              {item.errorMessage || EMPTY_STRING}
            </span>

            <span className="time">
              {item.time ? dayjs(item.time).fromNow() : EMPTY_STRING}
            </span>
          </button>
        ))}
      </div>
    </Wrapper>
  );
};

export default RecentFailure;
