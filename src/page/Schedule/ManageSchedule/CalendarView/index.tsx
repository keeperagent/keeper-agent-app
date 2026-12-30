import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import {
  DatesSetArg,
  EventClickArg,
  EventContentArg,
} from "@fullcalendar/core";
import { ISchedule, IScheduleRun, AgentScheduleStatus } from "@/electron/type";
import { Tooltip } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useGetListScheduleRun,
  useOnExecutionUpdated,
  useTranslation,
} from "@/hook";
import EventHint from "./EventHint";
import EventMenu from "./EventMenu";
import { CalendarWrapper, EventTile } from "./style";
import { generateCalendarEvents, ICalendarItem } from "./util";

interface IProps {
  listSchedule: ISchedule[];
  runningAgentScheduleIds: number[];
  isStopAllSchedule: boolean;
  onEditSchedule: (schedule: ISchedule) => void;
  onRunScheduleNow: (scheduleId: number) => void;
  onViewLog: (scheduleId: number) => void;
  onTogglePause: (scheduleId: number, isPaused: boolean) => void;
}

type IOpenMenu = {
  item: ICalendarItem;
  position: DOMRect;
};

const GRAY_EVENT_COLOR = "var(--color-text-secondary)";
const MONTH_VIEW = "dayGridMonth";
const TIME_VIEW_HEIGHT = "max(40rem, calc(100vh - 25rem))";
const TIME_FORMAT = "HH:mm";
const MAX_RUN_PER_DAY = { month: 3, week: 6 };
const MAX_SIDE_BY_SIDE = { week: 2, day: 5 };
const NO_RUN: IScheduleRun[] = [];

const STATUS_MARK: Record<string, string> = {
  [AgentScheduleStatus.SUCCESS]: "✓",
  [AgentScheduleStatus.ERROR]: "✕",
  [AgentScheduleStatus.INTERRUPTED]: "■",
  [AgentScheduleStatus.SKIPPED]: "–",
};

const SCHEDULE_PALETTE = [
  "#45aaf2",
  "#fd9644",
  "#26de81",
  "#E84393",
  "#ffd32a",
  "#2bcbba",
  "#e17055",
  "#0984E3",
  "#C4E538",
  "#FD79A8",
  "#00B894",
  "#FDCB6E",
  "#0652DD",
  "#fa8231",
  "#17c0eb",
  "#badc58",
  "#1289A7",
  "#f368e0",
  "#fed330",
  "#20bf6b",
  "#74b9ff",
  "#eccc68",
  "#00CEC9",
  "#6ab04c",
  "#2d98da",
  "#B8E994",
  "#6a89cc",
  "#0fb9b1",
  "#1dd1a1",
  "#ff6b9d",
];

const getScheduleColor = (scheduleId: number): string => {
  return SCHEDULE_PALETTE[scheduleId % SCHEDULE_PALETTE.length];
};

// the sign in front of the time. A run in the future has no sign
const getMark = ({ outcome }: ICalendarItem): string => {
  return STATUS_MARK[outcome?.status || ""] || "";
};

const CalendarView = ({
  listSchedule,
  runningAgentScheduleIds,
  isStopAllSchedule,
  onEditSchedule,
  onRunScheduleNow,
  onViewLog,
  onTogglePause,
}: IProps) => {
  const { translate } = useTranslation();

  const now = new Date();
  const [visibleRange, setVisibleRange] = useState({
    start: new Date(now.getFullYear(), now.getMonth(), 1),
    end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
  });

  const [viewType, setViewType] = useState(MONTH_VIEW);
  const [openMenu, setOpenMenu] = useState<IOpenMenu | null>(null);
  const calendarRef = useRef<FullCalendar>(null);
  const isMonth = viewType === MONTH_VIEW;

  const { data, getListScheduleRun } = useGetListScheduleRun();
  // the answer can still be for the month the user just left
  const listRun =
    data?.startTime === visibleRange.start.getTime() ? data.listRun : NO_RUN;

  const loadHistory = useCallback(() => {
    getListScheduleRun({
      startTime: visibleRange.start.getTime(),
      endTime: visibleRange.end.getTime(),
    });
  }, [visibleRange]);
  const loadHistoryRef = useRef(loadHistory);
  loadHistoryRef.current = loadHistory;

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const onExecutionUpdated = useCallback(() => {
    loadHistoryRef.current();
  }, []);
  useOnExecutionUpdated(onExecutionUpdated);

  const events = useMemo(
    () =>
      generateCalendarEvents(
        listSchedule,
        runningAgentScheduleIds,
        isStopAllSchedule,
        listRun,
        {
          rangeStart: visibleRange.start,
          rangeEnd: visibleRange.end,
          maxRunPerDay: isMonth ? MAX_RUN_PER_DAY.month : MAX_RUN_PER_DAY.week,
          hasTopRow: !isMonth,
        },
      ),
    [
      listSchedule,
      runningAgentScheduleIds,
      isStopAllSchedule,
      listRun,
      visibleRange,
      isMonth,
    ],
  );

  // week and day open one hour before now, not at 00:00
  useEffect(() => {
    if (!isMonth) {
      const hour = Math.max(dayjs().hour() - 1, 0);
      calendarRef.current?.getApi().scrollToTime({ hours: hour });
    }
  }, [isMonth, visibleRange]);

  const onDatesSet = (dateInfo: DatesSetArg) => {
    setVisibleRange({ start: dateInfo.start, end: dateInfo.end });
    setViewType(dateInfo.view.type);
  };

  const onEventClick = ({ event, el }: EventClickArg) => {
    setOpenMenu({
      item: event.extendedProps as ICalendarItem,
      position: el.getBoundingClientRect(),
    });
  };

  const onCloseMenu = useCallback(() => setOpenMenu(null), []);

  const renderEventContent = (eventArg: EventContentArg) => {
    const item = eventArg.event.extendedProps as ICalendarItem;
    const { schedule, isPaused, isMany, runCount, outcome } = item;
    const { start } = eventArg.event;

    const isToday = dayjs(start).isSame(dayjs(), "day");
    const isRunning =
      outcome?.status === AgentScheduleStatus.RUNNING ||
      (isMany && isToday && item.isRunning);
    const mark = getMark(item);
    // a pause stops the next runs, but the runs of the past keep their color
    const isGray =
      outcome?.status === AgentScheduleStatus.SKIPPED || (!outcome && isPaused);

    return (
      <Tooltip
        title={<EventHint item={item} start={start} />}
        placement="top"
        mouseEnterDelay={0.4}
        open={openMenu ? false : undefined}
      >
        <EventTile
          $color={isGray ? GRAY_EVENT_COLOR : getScheduleColor(schedule.id!)}
          $isGray={isGray}
        >
          {mark && (
            <span className={`mark ${outcome?.status || ""}`}>{mark}</span>
          )}
          {!isMany && (
            <span className="time">{dayjs(start).format(TIME_FORMAT)}</span>
          )}
          <span className="title">{eventArg.event.title}</span>
          {isMany && (
            <span className="time">
              · {runCount} {translate("agentAnalytic.runs")}
            </span>
          )}
          {isRunning && <span className="running-badge" />}
        </EventTile>
      </Tooltip>
    );
  };

  return (
    <CalendarWrapper>
      <FullCalendar
        ref={calendarRef}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={MONTH_VIEW}
        headerToolbar={{
          left: "prev,next today",
          center: "",
          right: "title dayGridMonth,timeGridWeek,timeGridDay",
        }}
        buttonText={{
          today: translate("calendar.today"),
          month: translate("calendar.month"),
          week: translate("calendar.week"),
          day: translate("calendar.day"),
        }}
        events={events}
        eventContent={renderEventContent}
        eventClick={onEventClick}
        datesSet={onDatesSet}
        height={isMonth ? "auto" : TIME_VIEW_HEIGHT}
        fixedWeekCount={false}
        dayMaxEvents={3}
        allDaySlot={events.some((event) => event.allDay)}
        allDayContent=""
        slotEventOverlap={false}
        views={{
          timeGridWeek: { eventMaxStack: MAX_SIDE_BY_SIDE.week },
          timeGridDay: { eventMaxStack: MAX_SIDE_BY_SIDE.day },
        }}
        nowIndicator
        eventMinHeight={24}
        slotLabelInterval="01:00:00"
        slotLabelContent={(slot) => dayjs(slot.date).format(TIME_FORMAT)}
      />

      {openMenu && (
        <EventMenu
          item={openMenu.item}
          position={openMenu.position}
          onClose={onCloseMenu}
          onRunNow={onRunScheduleNow}
          onViewLog={onViewLog}
          onEdit={onEditSchedule}
          onTogglePause={onTogglePause}
        />
      )}
    </CalendarWrapper>
  );
};

export default CalendarView;
