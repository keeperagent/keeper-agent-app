import lodash from "lodash";
import cronstrue from "cronstrue";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  ComponentType,
} from "react";
import {
  Button,
  PaginationProps,
  Popconfirm,
  Table,
  Segmented,
  Switch,
  message,
  Tooltip,
  Select,
} from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import qs from "qs";
import dayjs from "dayjs";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import {
  CAMPAIGN_STATUS,
  SCHEDULE_REPEAT,
  SORT_ORDER,
} from "@/electron/constant";
import { DeleteButton, IconButton, IconButtonGroup } from "@/component/Button";
import {
  SearchInput,
  TotalData,
  AnimatedNumber,
  RunResult,
  RecentRuns,
  RunStatusSelect,
} from "@/component";
import { onShowFullText } from "@/component/ListItemCell";
import { actSetPageName } from "@/redux/layout";
import { actSetPageSize } from "@/redux/schedule";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import {
  useGetListRunningWorkflow,
  useTranslation,
  useUpdateSchedule,
} from "@/hook";
import {
  useDeleteSchedule,
  useGetListSchedule,
  useUpdatePreference,
  useStopAllWorkflow,
  useRunScheduleNow,
  useGetRunningAgentSchedule,
  useOnExecutionUpdated,
} from "@/hook";
import type { IpcGetListSchedulePayload } from "@/electron/ipcTypes";
import { IRunningWorkflow, ISchedule } from "@/electron/type";
import {
  EditIcon,
  DownArrowIcon,
  UpArrowIcon,
  CollapseLineIcon,
  ExpandLineIcon,
  EyeOpenIcon,
  PlayOutlineIcon,
  SpinIcon,
  CalendarIcon,
} from "@/component/Icon";
import {
  actSaveSelectedSchedule,
  actSetTableViewMode,
  actSetSortField,
  actSetActiveAgentRuns,
  actSetModalOpen,
} from "@/redux/schedule";
import {
  formatTime,
  formatDurationBetween,
  formatTimeToDate,
} from "@/service/util";
import {
  EMPTY_STRING,
  TABLE_PAGE_OPTION,
  PAGE_SIZE_CHANGER,
} from "@/config/constant";
import ModalSchedule from "./ModalSchedule";
import CalendarView from "./CalendarView";
import StepChain from "./StepChain";
import {
  Wrapper,
  ExpandIconWrapper,
  IconWrapper,
  ScheduleNameWrapper,
  ExpandRowWrapper,
} from "./style";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

const ElapsedCounter = ({ startedAt }: { startedAt: number }) => {
  const [elapsed, setElapsed] = useState(Date.now() - startedAt);

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  return <span>{formatDurationBetween(startedAt, startedAt + elapsed)}</span>;
};

let searchTimeOut: any = null;

const TABLE_VIEW_MODE = {
  EXPAND_ROW: "EXPAND_ROW",
  COLLAPSE_ROW: "COLLAPSE_ROW",
  CALENDAR: "CALENDAR",
};
const getRepeatationLabel = (value: string, translate: any) => {
  const mapValue = {
    [SCHEDULE_REPEAT.NO_REPEAT]: translate("schedule.noRepeat"),
    [SCHEDULE_REPEAT.EVERY_DAY]: translate("schedule.everyDay"),
    [SCHEDULE_REPEAT.ODD_DAY]: translate("schedule.oddDay"),
    [SCHEDULE_REPEAT.EVEN_DAY]: translate("schedule.evenDay"),
  };
  return mapValue[value];
};

const renderColumns = (
  onToggleActiveStatus: (scheduleId: number, isPaused: boolean) => void,
  onEditSchedule: (scheduleJob: ISchedule) => void,
  translate: any,
  locale: string,
  listRunningWorkflow: IRunningWorkflow[],
  onViewLog: (scheduleId: number) => void,
  searchText: string,
  onRunScheduleNow: (scheduleId: number) => void,
  runningAgentScheduleIds: number[],
  isStopAllSchedule: boolean,
) => [
  {
    title: translate("indexTable"),
    dataIndex: "index",
    width: 70,
  },
  {
    title: translate("name"),
    dataIndex: "name", // no width: it takes all the space that is left
    render: (_: any, schedule: ISchedule) => {
      return (
        <ScheduleNameWrapper onClick={() => onEditSchedule(schedule)}>
          <div className="name">
            <span className="name-text" onMouseEnter={onShowFullText}>
              <Highlighter
                textToHighlight={schedule?.name || ""}
                searchWords={[searchText]}
                highlightClassName="highlight"
              />
            </span>
          </div>
          <div className="note" onMouseEnter={onShowFullText}>
            <Highlighter
              textToHighlight={schedule?.note || ""}
              searchWords={[searchText]}
              highlightClassName="highlight"
            />
          </div>
        </ScheduleNameWrapper>
      );
    },
  },

  {
    title: translate("schedule.steps"),
    dataIndex: "listStep",
    width: 80,
    align: "center",
    render: (listStep: any[]) => (
      <AnimatedNumber value={listStep?.length || 0} />
    ),
  },
  {
    title: translate("schedule.scheduleColumn"),
    dataIndex: "schedule",
    width: 180,
    render: (_: any, record: ISchedule) => {
      if (record.cronExpr) {
        let humanReadable = "";
        try {
          humanReadable = cronstrue.toString(record.cronExpr);
        } catch {}

        return (
          <div className="schedule-cell">
            {humanReadable && <span>{humanReadable}</span>}
          </div>
        );
      }

      const date = new Date(record.startTime!);

      return (
        <div className="schedule-cell">
          <span>{dayjs(date).format("hh:mm a")}</span>
          <span className="repeat-label">
            {getRepeatationLabel(record.repeat || "", translate)}
          </span>
        </div>
      );
    },
  },
  {
    title: translate("schedule.nextRun"),
    dataIndex: "nextRunAt",
    width: 150,
    render: (nextRunAt: number, record: ISchedule) => {
      if (record?.isPaused || isStopAllSchedule) {
        return <span className="no-run">{translate("paused")}</span>;
      }
      if (!nextRunAt) {
        return <span className="no-run">{EMPTY_STRING}</span>;
      }
      return (
        <span title={formatTimeToDate(nextRunAt)}>
          {dayjs(nextRunAt).fromNow()}
        </span>
      );
    },
  },
  {
    title: translate("pipeline.lastRun"),
    dataIndex: "lastRun",
    width: 220,
    render: (_: any, record: ISchedule) => (
      <RunResult
        run={record?.lastRun}
        listRunning={lodash.filter(listRunningWorkflow, {
          scheduleId: record?.id,
        })}
      />
    ),
  },
  {
    title: translate("pipeline.recentRuns"),
    dataIndex: "recentExecutions",
    width: 140,
    render: (_: any, record: ISchedule) => (
      <RecentRuns
        listExecution={record?.recentExecutions || []}
        onClick={() => onViewLog(record?.id!)}
      />
    ),
  },
  {
    title: translate("schedule.active"),
    dataIndex: "isPaused",
    width: 90,
    align: "center",
    render: (isPaused: boolean, record: ISchedule) => (
      <Switch
        checked={!isPaused}
        size="small"
        onChange={(checked: boolean) =>
          onToggleActiveStatus(record?.id!, !checked)
        }
      />
    ),
  },
  {
    title: "",
    width: 130,
    render: (_: any, record: ISchedule) => {
      const isRunning = runningAgentScheduleIds.includes(record?.id!);

      return (
        <IconButtonGroup>
          {isRunning ? (
            <IconButton
              className="spin"
              title={translate("running")}
              icon={<SpinIcon />}
            />
          ) : (
            <IconButton
              title={translate("schedule.runNow")}
              icon={<PlayOutlineIcon />}
              onClick={() => onRunScheduleNow(record?.id!)}
            />
          )}
          <IconButton
            title={translate("schedule.viewLog")}
            icon={<EyeOpenIcon />}
            onClick={() => onViewLog(record?.id!)}
          />
          <IconButton
            title={translate("schedule.editSteps")}
            icon={<EditIcon />}
            onClick={() => onEditSchedule(record)}
          />
        </IconButtonGroup>
      );
    },
  },
];

const ManageSchedule = (props: any) => {
  const getDataIntervalRef = useRef<any>(null);
  const {
    totalData,
    listSchedule,
    tableViewMode,
    preference,
    listRunningWorkflow,
    sortField,
    pageSize = TABLE_PAGE_OPTION[0],
    runningAgentScheduleIds,
  } = props;

  const { translate, locale } = useTranslation();
  const [page, onSetPage] = useState(1);
  const [status, setStatus] = useState<CAMPAIGN_STATUS | undefined>(undefined);
  const [searchText, onSetSearchText] = useState("");
  const [isBtnLoading, setBtnLoading] = useState(false);
  const [selectedRowKeys, onSetSelectedRowKeys] = useState([]);
  const [expandedRowKeys, setExpanedRowKeys] = useState<any[]>([]);
  const navigate = useNavigate();
  const intervalRef = useRef<any>(null);

  useEffect(() => {
    if (!tableViewMode) {
      props?.actSetTableViewMode(TABLE_VIEW_MODE.EXPAND_ROW);
    }
  }, [tableViewMode]);

  const { getListSchedule } = useGetListSchedule();
  const { updateSchedule } = useUpdateSchedule();
  const { updatePreference } = useUpdatePreference();
  const { stopAllWorkflow } = useStopAllWorkflow();
  const { runScheduleNow } = useRunScheduleNow();

  const handleRunScheduleNow = (scheduleId: number) => {
    props.actSetActiveAgentRuns([...runningAgentScheduleIds, scheduleId]);
    runScheduleNow(scheduleId);
  };

  const {
    loading: isDeleteLoading,
    isSuccess: isDeleteSuccess,
    deleteSchedule,
  } = useDeleteSchedule();
  const { getListRunningWorkflow } = useGetListRunningWorkflow();
  const { getRunningAgentSchedule } = useGetRunningAgentSchedule();
  const location = useLocation();
  const { search } = location;
  const { scheduleId } = qs.parse(search, { ignoreQueryPrefix: true });

  useEffect(() => {
    clearTimeout(searchTimeOut);
    searchTimeOut = setTimeout(() => {
      getListSchedule({
        page,
        pageSize,
        searchText,
        sortBy: sortField,
        scheduleId: scheduleId ? Number(scheduleId) : undefined,
        status,
      });
    }, 200);

    clearInterval(getDataIntervalRef.current);
    getDataIntervalRef.current = setInterval(() => {
      getListSchedule({
        page,
        pageSize,
        searchText,
        sortBy: sortField,
        scheduleId: scheduleId ? Number(scheduleId) : undefined,
        status,
      });
    }, 10000);

    return () => {
      clearTimeout(searchTimeOut);
      clearInterval(getDataIntervalRef.current);
    };
  }, [page, pageSize, searchText, sortField, scheduleId, status]);

  const listQueryRef = useRef<IpcGetListSchedulePayload | null>(null);
  listQueryRef.current = {
    page,
    pageSize,
    searchText,
    sortBy: sortField,
    scheduleId: scheduleId ? Number(scheduleId) : undefined,
    status,
  };

  const onExecutionUpdated = useCallback(() => {
    getListSchedule(listQueryRef.current!);
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  useEffect(() => {
    setTimeout(() => {
      getListRunningWorkflow();
    }, 5000);

    intervalRef.current = setInterval(() => {
      getListRunningWorkflow();
    }, 10000);

    return () => {
      clearInterval(intervalRef.current);
    };
  }, []);

  useEffect(() => {
    getRunningAgentSchedule();
    const runningScheduleInterval = setInterval(getRunningAgentSchedule, 3000);

    return () => clearInterval(runningScheduleInterval);
  }, []);

  useEffect(() => {
    props?.actSetPageName(translate("sidebar.schedule"));
  }, []);

  useEffect(() => {
    if (!isDeleteLoading && isDeleteSuccess) {
      getListSchedule({
        page,
        pageSize,
        searchText,
        sortBy: sortField,
        status,
      });
      onSetSelectedRowKeys([]);

      setTimeout(() => {
        setBtnLoading(false);
      }, 3000);
    }
  }, [
    isDeleteLoading,
    isDeleteSuccess,
    page,
    pageSize,
    searchText,
    sortField,
    status,
  ]);

  const onRowSelectionChange = (selectedKeys: any) => {
    onSetSelectedRowKeys(selectedKeys);
  };

  const onShowTotalData = () => {
    let text = `${totalData} ${translate("data")}`;
    if (selectedRowKeys?.length > 0) {
      text += `. ${selectedRowKeys?.length} ${translate("data")} ${translate(
        "selected",
      )}`;
    }

    return <TotalData text={text} />;
  };

  const rowSelection = {
    selectedRowKeys,
    onChange: onRowSelectionChange,
    columnWidth: 50,
  };

  const onTableChange = (pagination?: PaginationProps) => {
    pagination?.current !== page && onSetPage(pagination?.current!);
    pagination?.pageSize !== pageSize &&
      props.actSetPageSize(pagination?.pageSize!);
  };

  const onOpenModalSchedule = () => {
    props?.actSetModalOpen(true);
  };

  const onDeleteSchedule = () => {
    deleteSchedule(selectedRowKeys);
    setBtnLoading(true);
  };

  const dataSource: any[] = useMemo(() => {
    return listSchedule?.map((schedule: ISchedule, index: number) => ({
      ...schedule,
      index: (page - 1) * pageSize + index + 1,
    }));
  }, [listSchedule, page, pageSize]);

  const calendarSchedules: ISchedule[] = listSchedule || [];

  const onEditSchedule = (scheduleJob: any) => {
    props?.actSetModalOpen(true);
    props?.actSaveSelectedSchedule(scheduleJob);
  };

  const onViewLog = (scheduleId: number) => {
    navigate(`/dashboard/pipeline?mode=HISTORY&scheduleId=${scheduleId}`);
  };

  const expandedRowRender = (schedule: ISchedule) => {
    const isRunning = runningAgentScheduleIds.includes(schedule?.id!);
    const hasExecutionData = Boolean(schedule?.lastStartedAt);

    return (
      <ExpandRowWrapper>
        <div className="date">
          <div className="item">
            <div className="label">{translate("createAt")}:</div>
            <div className="value">
              {formatTime(Number(schedule?.createAt), locale)}
            </div>
          </div>

          <div className="item">
            <div className="label">{translate("updateAt")}:</div>
            <div className="value">
              {formatTime(Number(schedule?.updateAt), locale)}
            </div>
          </div>

          {hasExecutionData && (
            <Fragment>
              <div className="item">
                <div className="label">{translate("campaign.startTime")}:</div>
                <div className="value">
                  {formatTimeToDate(schedule.lastStartedAt!)}
                </div>
              </div>

              {isRunning ? (
                <div className="item">
                  <div className="label">
                    {translate("schedule.runningFor")}:
                  </div>
                  <div className="value">
                    <ElapsedCounter startedAt={schedule.lastStartedAt!} />
                  </div>
                </div>
              ) : (
                <Fragment>
                  {schedule.lastEndTime &&
                    schedule.lastEndTime > schedule.lastStartedAt! && (
                      <Fragment>
                        <div className="item">
                          <div className="label">
                            {translate("campaign.endTime")}:
                          </div>
                          <div className="value">
                            {formatTimeToDate(schedule.lastEndTime)}
                          </div>
                        </div>

                        <div className="item">
                          <div className="label">
                            {translate("campaign.duration")}:
                          </div>
                          <div className="value">
                            {formatDurationBetween(
                              schedule.lastStartedAt!,
                              schedule.lastEndTime,
                            )}
                          </div>
                        </div>
                      </Fragment>
                    )}
                </Fragment>
              )}
            </Fragment>
          )}
        </div>

        <StepChain listStep={schedule.listStep || []} />
      </ExpandRowWrapper>
    );
  };

  const onChangeViewMode = (value: string | number) => {
    props?.actSetTableViewMode(value?.toString());
  };

  const scheduleIdKey = lodash.map(dataSource, "id").join(",");
  useEffect(() => {
    if (tableViewMode === TABLE_VIEW_MODE.COLLAPSE_ROW) {
      setExpanedRowKeys([]);
    } else if (tableViewMode === TABLE_VIEW_MODE.EXPAND_ROW) {
      setExpanedRowKeys(dataSource?.map((data: any) => data?.id!) || []);
    }
  }, [tableViewMode, scheduleIdKey]);

  const handleExpand = (expanded: boolean, record: any) => {
    setExpanedRowKeys(
      expanded
        ? expandedRowKeys.filter((rowId: any) => rowId !== record?.id)
        : [...expandedRowKeys, record?.id],
    );
  };

  const renderExpandIcon = ({ expanded, record }: any) => {
    return expanded ? (
      <ExpandIconWrapper onClick={(_e: any) => handleExpand(expanded, record)}>
        <DownArrowIcon />
      </ExpandIconWrapper>
    ) : (
      <ExpandIconWrapper onClick={(_e: any) => handleExpand(expanded, record)}>
        <UpArrowIcon />
      </ExpandIconWrapper>
    );
  };

  const onToggleSchedule = async (checked: boolean) => {
    await updatePreference({
      id: preference?.id,
      isStopAllSchedule: !checked,
    });
    if (!checked) {
      stopAllWorkflow();
    }

    if (checked) {
      message.info(translate("schedule.appReadyToRunStep"));
    } else {
      message.warning(translate("schedule.appStopToRunStep"));
    }
  };

  const onToggleActiveStatus = async (
    scheduleId: number,
    isPaused: boolean,
  ) => {
    updateSchedule({
      id: scheduleId,
      isPaused,
    });
  };

  const listSortField = [
    {
      label: translate("schedule.nextRun"),
      value: "nextRunAt",
    },
    {
      label: translate("createdAt"),
      value: "createAt",
    },
    {
      label: translate("updatedAt"),
      value: "updateAt",
    },
    {
      label: translate("running"),
      value: "isRunning",
    },
  ];

  const listSortOrder = useMemo(
    () => [
      {
        label: translate("ascending"),
        value: SORT_ORDER.ASC,
      },
      {
        label: translate("descending"),
        value: SORT_ORDER.DESC,
      },
    ],
    [translate],
  );

  const onChangeStatus = (value?: CAMPAIGN_STATUS) => {
    onSetSelectedRowKeys([]);
    setStatus(value);
    onSetPage(1);
  };

  const onChangeSortField = (value: string) => {
    props?.actSetSortField({
      ...sortField,
      field: value,
    });
  };

  const onChangeSortOrder = (value: string) => {
    props?.actSetSortField({
      ...sortField,
      order: value,
    });
  };

  return (
    <Wrapper>
      <title>{translate("sidebar.schedule")}</title>

      <div className="heading">
        <SearchInput
          onChange={onSetSearchText}
          value={searchText}
          placeholder={translate("button.search")}
          style={{ marginRight: "var(--margin-right)", width: "24rem" }}
        />

        <Segmented
          options={[
            {
              value: TABLE_VIEW_MODE.COLLAPSE_ROW,
              icon: (
                <IconWrapper>
                  <CollapseLineIcon />
                </IconWrapper>
              ),
            },
            {
              value: TABLE_VIEW_MODE.EXPAND_ROW,
              icon: (
                <IconWrapper>
                  <ExpandLineIcon />
                </IconWrapper>
              ),
            },
            {
              value: TABLE_VIEW_MODE.CALENDAR,
              icon: (
                <IconWrapper>
                  <CalendarIcon />
                </IconWrapper>
              ),
            },
          ]}
          value={tableViewMode}
          onChange={onChangeViewMode}
          size="large"
        />

        <RunStatusSelect
          value={status}
          onChange={onChangeStatus}
          style={{ marginLeft: "var(--margin-left)", width: "15rem" }}
          passedText={translate("campaign.succeeded")}
        />

        <Select
          className="custom-select"
          placeholder={translate("sortBy")}
          allowClear
          size="large"
          options={listSortField}
          style={{ width: "14rem", marginLeft: "var(--margin-left)" }}
          value={sortField?.field || null}
          onChange={onChangeSortField}
          loading={false}
        />

        <Select
          className="custom-select"
          placeholder={translate("sortOrder")}
          allowClear
          size="large"
          options={listSortOrder}
          style={{ marginLeft: "var(--margin-left)", width: "14rem" }}
          value={sortField?.order || null}
          onChange={onChangeSortOrder}
          loading={false}
        />

        <Tooltip
          title={
            preference?.isStopAllSchedule
              ? translate("schedule.schedulesPaused")
              : translate("schedule.schedulesActive")
          }
        >
          <Switch
            style={{ marginRight: "auto", marginLeft: "var(--margin-left)" }}
            checkedChildren={translate("schedule.switchOn")}
            unCheckedChildren={translate("schedule.switchOff")}
            onChange={onToggleSchedule}
            checked={!preference?.isStopAllSchedule}
          />
        </Tooltip>

        <Button
          type="primary"
          style={{
            marginRight: "var(--margin-right)",
            marginLeft: "var(--margin-left)",
          }}
          onClick={onOpenModalSchedule}
        >
          {translate("button.createNew")}
        </Button>

        <Popconfirm
          title={
            <span
              style={{
                width: "30rem",
                display: "block",
              }}
            >
              {translate("confirmDelete")}
            </span>
          }
          onConfirm={onDeleteSchedule}
          placement="left"
          disabled={selectedRowKeys?.length === 0}
        >
          <span>
            <DeleteButton
              text={translate("button.delete")}
              loading={isBtnLoading}
            />
          </span>
        </Popconfirm>
      </div>

      {tableViewMode === TABLE_VIEW_MODE.CALENDAR ? (
        <CalendarView
          listSchedule={calendarSchedules}
          runningAgentScheduleIds={runningAgentScheduleIds || []}
          onEditSchedule={onEditSchedule}
        />
      ) : (
        <Table
          rowSelection={rowSelection}
          rowKey={(data) => data?.id!}
          dataSource={dataSource}
          // @ts-ignore
          columns={renderColumns(
            onToggleActiveStatus,
            onEditSchedule,
            translate,
            locale,
            listRunningWorkflow,
            onViewLog,
            searchText,
            handleRunScheduleNow,
            runningAgentScheduleIds || [],
            Boolean(preference?.isStopAllSchedule),
          )}
          pagination={{
            total: totalData,
            pageSize,
            pageSizeOptions: TABLE_PAGE_OPTION,
            current: page,
            showSizeChanger: PAGE_SIZE_CHANGER,
            size: "small",
            showTotal: onShowTotalData,
            locale: { items_per_page: `/ ${translate("page")}` },
          }}
          virtual
          scroll={{ x: 1400, y: 700 }}
          loading={isDeleteLoading}
          onChange={onTableChange}
          size="middle"
          expandable={{
            expandedRowRender,
            expandIcon: renderExpandIcon,
            expandedRowKeys,
            columnWidth: 30,
          }}
        />
      )}

      <ModalSchedule />
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    listSchedule: state?.Schedule?.listSchedule,
    totalData: state?.Schedule?.totalData,
    tableViewMode: state?.Schedule?.tableViewMode,
    preference: state?.Preference?.preference,
    listRunningWorkflow: state?.WorkflowRunner?.listRunningWorkflow || [],
    sortField: state?.Schedule?.sortField,
    pageSize: state?.Schedule?.pageSize,
    runningAgentScheduleIds: state?.Schedule?.runningAgentScheduleIds || [],
  }),
  {
    actSetPageName,
    actSaveSelectedSchedule,
    actSetModalOpen,
    actSetTableViewMode,
    actSetSortField,
    actSetPageSize,
    actSetActiveAgentRuns,
  },
)(ManageSchedule);
