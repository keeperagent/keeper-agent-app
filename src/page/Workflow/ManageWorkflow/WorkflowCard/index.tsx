import { ComponentType, useMemo } from "react";
import dayjs from "dayjs";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import { Checkbox } from "antd";
import { IWorkflow } from "@/electron/type";
import { formatTime } from "@/service/util";
import { useTranslation } from "@/hook";
import { OutlineButton } from "@/component/Button";
import { EMPTY_STRING } from "@/config/constant";
import UsedByCampaign from "../UsedByCampaign";
import CardMenu from "./CardMenu";
import WorkflowPreview from "./WorkflowPreview";
import { getPreview } from "./util";
import { CardWrapper } from "./style";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

type IProps = {
  workflow: IWorkflow;
  searchText: string;
  isSelected: boolean;
  onSelect: (workflowId: number, isSelected: boolean) => void;
  onOpenEditor: (workflow: IWorkflow) => void;
  onOpenSetting: (workflow: IWorkflow) => void;
  onDuplicate: (workflow: IWorkflow) => void;
  onExport: (workflowId: number) => void;
  onDelete: (workflowId: number) => void;
};

const WorkflowCard = (props: IProps) => {
  const {
    workflow,
    searchText,
    isSelected,
    onSelect,
    onOpenEditor,
    onOpenSetting,
    onDuplicate,
    onExport,
    onDelete,
  } = props;
  const { translate, locale } = useTranslation();
  const preview = useMemo(() => getPreview(workflow?.data), [workflow?.data]);
  const campaignCount = workflow?.listCampaign?.length || 0;

  const processorText = `${preview.processorCount} ${translate(
    preview.processorCount === 1 ? "workflow.processor" : "workflow.processors",
  )}`;
  const campaignText =
    campaignCount === 0
      ? translate("workflow.notUsedYet")
      : `${translate("usedBy")} ${campaignCount} ${translate(
          campaignCount === 1 ? "campaign" : "workflow.campaigns",
        )}`;

  return (
    <CardWrapper className={isSelected ? "selected" : ""}>
      <WorkflowPreview
        preview={preview}
        onClick={() => onOpenEditor(workflow)}
      />

      <Checkbox
        className="checkbox"
        checked={isSelected}
        onChange={(event) => onSelect(workflow?.id!, event.target.checked)}
      />

      <div className="body">
        <div className="title">
          <span
            className="name"
            title={workflow?.name}
            onClick={() => onOpenEditor(workflow)}
          >
            <Highlighter
              textToHighlight={workflow?.name || EMPTY_STRING}
              searchWords={[searchText]}
              highlightClassName="highlight"
            />
          </span>
          <CardMenu
            workflow={workflow}
            onOpenSetting={onOpenSetting}
            onDuplicate={onDuplicate}
            onExport={onExport}
            onDelete={onDelete}
          />
        </div>

        <div className="note" title={workflow?.note}>
          <Highlighter
            textToHighlight={workflow?.note || ""}
            searchWords={[searchText]}
            highlightClassName="highlight"
          />
        </div>

        <div className="info">
          {workflow?.group?.name && <span>{workflow.group.name} · </span>}
          <span>{processorText} · </span>
          <UsedByCampaign workflow={workflow}>
            <span className={campaignCount > 0 ? "campaign" : ""}>
              {campaignText}
            </span>
          </UsedByCampaign>
        </div>

        <div className="footer">
          <span
            className="date"
            title={formatTime(Number(workflow?.updateAt), locale)}
          >
            {dayjs(Number(workflow?.updateAt)).format("YYYY-MM-DD")}
          </span>

          <OutlineButton
            text={translate("button.edit")}
            onClick={() => onOpenEditor(workflow)}
          />
        </div>
      </div>
    </CardWrapper>
  );
};

export default WorkflowCard;
