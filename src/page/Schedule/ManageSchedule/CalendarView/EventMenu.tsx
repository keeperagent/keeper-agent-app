import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Popover } from "antd";
import { OutlineButton } from "@/component/Button";
import {
  EditIcon,
  EyeOpenIcon,
  PauseIcon,
  PlayOutlineIcon,
} from "@/component/Icon";
import { ISchedule } from "@/electron/type";
import { useTranslation } from "@/hook";
import EventDetail from "./EventDetail";
import { MenuAnchor, MenuWrapper } from "./style";
import type { ICalendarItem } from "./util";

const MENU_CLASS = "calendar-event-menu";

type IProps = {
  item: ICalendarItem;
  position: DOMRect; // of the clicked tile
  onClose: () => void;
  onRunNow: (scheduleId: number) => void;
  onViewLog: (scheduleId: number) => void;
  onEdit: (schedule: ISchedule) => void;
  onTogglePause: (scheduleId: number, isPaused: boolean) => void;
};

// not inside the tile: the calendar draws its tiles again when the data changes
const EventMenu = (props: IProps) => {
  const { item, position, onClose } = props;
  const { schedule, isRunning } = item;
  const { translate } = useTranslation();

  // the menu does not move with the tile, so it closes on scroll
  useEffect(() => {
    const onScroll = (event: Event) => {
      const target = event.target as HTMLElement;
      if (!target.closest?.(`.${MENU_CLASS}`)) {
        onClose();
      }
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [onClose]);

  const closeAfter = (action: () => void) => () => {
    action();
    onClose();
  };

  const content = (
    <MenuWrapper>
      <EventDetail item={item} />

      <div className="action">
        <OutlineButton
          text={translate(isRunning ? "running" : "schedule.runNow")}
          icon={<PlayOutlineIcon />}
          disabled={isRunning}
          onClick={closeAfter(() => props.onRunNow(schedule.id!))}
        />
        <OutlineButton
          text={translate("schedule.viewLog")}
          icon={<EyeOpenIcon />}
          onClick={closeAfter(() => props.onViewLog(schedule.id!))}
        />
        <OutlineButton
          text={translate("edit")}
          icon={<EditIcon />}
          onClick={closeAfter(() => props.onEdit(schedule))}
        />
        <OutlineButton
          text={translate(
            schedule.isPaused ? "schedule.resume" : "schedule.pause",
          )}
          icon={schedule.isPaused ? <PlayOutlineIcon /> : <PauseIcon />}
          onClick={closeAfter(() =>
            props.onTogglePause(schedule.id!, !schedule.isPaused),
          )}
        />
      </div>
    </MenuWrapper>
  );

  const { left, top, width, height } = position;
  return createPortal(
    <Popover
      open
      trigger="click"
      onOpenChange={onClose}
      content={content}
      classNames={{ root: MENU_CLASS }}
    >
      <MenuAnchor style={{ left, top, width, height }} />
    </Popover>,
    document.body,
  );
};

export default EventMenu;
