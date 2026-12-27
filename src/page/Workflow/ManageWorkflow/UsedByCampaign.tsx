import { ReactNode } from "react";
import { Dropdown } from "antd";
import { Link } from "react-router-dom";
import { ICampaign, IWorkflow } from "@/electron/type";
import { formatTime } from "@/service/util";
import { useTranslation } from "@/hook";
import { OptionWrapper } from "../style";

type IProps = {
  workflow: IWorkflow;
  children: ReactNode;
};

const UsedByCampaign = (props: IProps) => {
  const { workflow, children } = props;
  const { locale } = useTranslation();
  const listCampaign = workflow?.listCampaign || [];

  if (listCampaign.length === 0) {
    return children;
  }

  const items = listCampaign.map((campaign: ICampaign, index: number) => ({
    key: index,
    label: (
      <OptionWrapper>
        <Link
          to={`/dashboard/campaign?campaignId=${campaign?.id}&workflowId=${workflow?.id}&mode=VIEW_WORKFLOW`}
        >
          <div className="name">
            {index + 1}. {campaign?.name}
          </div>
          <div className="description">
            {formatTime(Number(campaign?.createAt), locale)}
          </div>
        </Link>
      </OptionWrapper>
    ),
  }));

  return (
    <span>
      <Dropdown menu={{ items }} placement="bottomLeft">
        {children}
      </Dropdown>
    </span>
  );
};

export default UsedByCampaign;
