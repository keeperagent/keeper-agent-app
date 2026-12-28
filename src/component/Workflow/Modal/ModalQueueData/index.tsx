import { Modal, Table, Badge, Row, Tag } from "antd";
import { connect } from "react-redux";
import _ from "lodash";
import { useMemo } from "react";
import { RootState } from "@/redux/store";
import { actSetModalQueueOpen } from "@/redux/workflowRunner";
import { IconButton, IconButtonGroup } from "@/component/Button";
import { TrashBoldIcon } from "@/component/Icon";
import { DeleteButton } from "@/component/Button";
import { useTranslation, useStopThread } from "@/hook";
import { ICampaign, IFlowProfile, IWorkflow } from "@/electron/type";
import { formatTimeToDate } from "@/service/util";
import { Wrapper } from "./style";
import FlowProfileDetail from "./FlowProfileDetail";
import ThreadVariable from "./ThreadVariable";

const renderColumns = (
  translate: any,
  runId: string | null,
  onDeleteThreads: (listThreadID: string[]) => Promise<void>,
) => [
  {
    title: translate("thread"),
    dataIndex: "index",
    width: "8%",
  },
  {
    title: translate("campaign.round"),
    dataIndex: "round",
    width: "8%",
  },
  {
    title: translate("workflow.createAt"),
    dataIndex: "initialTimestamp",
    width: "25%",
    render: (value: number) => formatTimeToDate(Number(value)),
  },
  {
    title: translate("workflow.lastestRun"),
    dataIndex: "startTimestamp",
    width: "25%",
    render: (value: number, record: IFlowProfile) => {
      const startTime = formatTimeToDate(Number(value));
      // its first node still runs
      if (record?.lastRunDuration === undefined) {
        return startTime;
      }
      const seconds = Math.round(record.lastRunDuration / 1000);
      return `${startTime} (${translate("take")} ${seconds}s)`;
    },
  },
  {
    title: translate("workflow.nextRun"),
    dataIndex: "nextRunTimestamp",
    width: "25%",
    render: (value: number, record: IFlowProfile) => {
      if (record?.isPaused) {
        return <Tag color="warning">{translate("workflow.waitingForYou")}</Tag>;
      }

      return (
        <span>
          <Badge
            status={value < new Date().getTime() ? "success" : "error"}
            style={{ marginRight: "0.7rem" }}
          />
          <span>{formatTimeToDate(Number(value))}</span>
        </span>
      );
    },
  },
  {
    title: "Profile",
    dataIndex: "profile",
    width: "10%",
    align: "center",
    render: (value: any, record: IFlowProfile) => {
      return (
        <div className="list-icon">
          <FlowProfileDetail>
            <ThreadVariable runId={runId} threadID={String(record?.threadID)} />
          </FlowProfileDetail>
        </div>
      );
    },
  },
  {
    title: "",
    dataIndex: "action",
    width: "5%",
    align: "center",
    render: (value: any, record: IFlowProfile) => {
      return (
        <IconButtonGroup>
          <IconButton
            title={translate("workflow.deleteThread")}
            icon={<TrashBoldIcon />}
            onClick={() => onDeleteThreads([String(record?.threadID)])}
            className="danger"
          />
        </IconButtonGroup>
      );
    },
  },
];

type IModalProps = {
  isModalQueueOpen: boolean;
  runId: string | null;
  actSetModalQueueOpen: (payload: boolean) => void;
  mapThread: {
    [threadID: string]: IFlowProfile;
  };
  selectedEdgeID: string | null;
  selectedNodeID: string | null;
  selectedCampaign: ICampaign | null;
  selectedWorkflow: IWorkflow | null;
};

const ModalQueueData = (props: IModalProps) => {
  const { translate } = useTranslation();
  const {
    isModalQueueOpen,
    runId,
    mapThread,
    selectedEdgeID,
    selectedNodeID,
    selectedCampaign,
    selectedWorkflow,
  } = props;
  const { stopThread } = useStopThread();

  const listFlowProfile = useMemo(() => {
    return Object.values(mapThread).filter((flowProfile: IFlowProfile) => {
      // a running profile has no edge and a waiting one has no node, so null must not match null
      if (selectedEdgeID !== null) {
        return flowProfile?.edgeID === selectedEdgeID;
      }
      return selectedNodeID !== null && flowProfile?.nodeID === selectedNodeID;
    });
  }, [selectedEdgeID, selectedNodeID, mapThread]);

  const dataSource: any[] = useMemo(() => {
    const listData = listFlowProfile?.map((flowProfile: IFlowProfile) => ({
      ...flowProfile,
      round: flowProfile?.profile?.round! + 1,
      index: Number(flowProfile?.threadID) + 1,
    }));

    return _.sortBy(listData, Number("threadID"));
  }, [listFlowProfile]);

  const onDeleteThreads = async (listThreadID: string[]) => {
    await stopThread(
      selectedWorkflow?.id || 0,
      selectedCampaign?.id || 0,
      listThreadID,
      runId,
    );
  };

  const onClearQueue = () => {
    onDeleteThreads(
      listFlowProfile.map((flowProfile) => String(flowProfile?.threadID)),
    );
  };

  const onCloseModal = () => {
    props?.actSetModalQueueOpen(false);
  };

  return (
    <Modal
      open={isModalQueueOpen}
      title={translate("workflow.queueData")}
      style={{ top: "6rem" }}
      footer={null}
      width="120rem"
      onCancel={onCloseModal}
      destroyOnHidden={true}
      zIndex={3}
    >
      <Wrapper>
        <Table
          // @ts-ignore
          columns={renderColumns(translate, runId, onDeleteThreads)}
          dataSource={dataSource}
          rowKey={(data) => data?.profile?.id!}
          pagination={false}
          size="small"
          scroll={{ x: "70rem", y: "60rem" }}
        />

        {dataSource?.length > 0 && (
          <Row justify="end" style={{ marginTop: "var(--margin-top)" }}>
            <DeleteButton
              text={translate("workflow.clearQueue")}
              onClick={onClearQueue}
              disabled={dataSource?.length === 0}
            />
          </Row>
        )}
      </Wrapper>
    </Modal>
  );
};

export default connect(
  (state: RootState) => ({
    isModalQueueOpen: state?.WorkflowRunner?.isModalQueueOpen,
    runId: state?.WorkflowRunner?.runId,
    mapThread: state?.WorkflowRunner.mapThread,
    selectedEdgeID: state?.WorkflowRunner.selectedEdgeID,
    selectedNodeID: state?.WorkflowRunner.selectedNodeID,
    selectedCampaign: state?.Campaign?.selectedCampaign,
    selectedWorkflow: state?.Workflow?.selectedWorkflow,
  }),
  { actSetModalQueueOpen },
)(ModalQueueData);
