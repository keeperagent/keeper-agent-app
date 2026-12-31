import { useState } from "react";
import { Alert, Tooltip } from "antd";
import { connect } from "react-redux";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { RootState } from "@/redux/store";
import { Code } from "@/component";
import { ReloadIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { actSetShouldShowResourceHelpAlert } from "@/redux/preference";
import ColumnConfig from "./ColumnConfig";
import ColumnPreview from "./ColumnPreview";
import { DEFAULT_COLUMN_ORDER, IColumnConfig } from "./util";
import { HelpWrapper, Wrapper, PreviewFooter } from "./style";

type IProps = {
  config: IColumnConfig;
  setConfig: (value: IColumnConfig) => void;
  isWithEncrypt?: boolean; // show the "Encrypted?" checkbox
  isAutoFocus?: boolean; // the cursor starts in the first box
  // give both to let the user reorder the columns by dragging
  columnOrder?: string[];
  setColumnOrder?: (value: string[]) => void;
  showResourceHelpAlert: boolean;
  actSetShouldShowResourceHelpAlert: (payload: boolean) => void;
};

const ColumnEditor = (props: IProps) => {
  const {
    setConfig,
    config,
    isWithEncrypt = false,
    isAutoFocus = false,
    columnOrder = DEFAULT_COLUMN_ORDER,
    setColumnOrder,
    showResourceHelpAlert,
  } = props;
  const [activeCol, setActiveCol] = useState<string | null>(null);
  const [draggingColKey, setDraggingColKey] = useState<string | null>(null);
  const { translate } = useTranslation();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const onCloseAlert = () => {
    props?.actSetShouldShowResourceHelpAlert(false);
  };

  const onDragStart = (event: DragStartEvent) => {
    setDraggingColKey(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggingColKey(null);
    if (!over || active.id === over.id) {
      return;
    }
    const fromIndex = columnOrder.indexOf(String(active.id));
    const toIndex = columnOrder.indexOf(String(over.id));
    setColumnOrder?.(arrayMove(columnOrder, fromIndex, toIndex));
    setActiveCol(null);
  };

  return (
    <Wrapper>
      {showResourceHelpAlert && (
        <Alert
          title={
            <HelpWrapper>
              {translate("resource.youCanPress")}
              <Code text="Tab" />
              {translate("resource.toMoveBetweenColumn")}
            </HelpWrapper>
          }
          type="warning"
          showIcon
          className="help"
          closable
          onClose={onCloseAlert}
        />
      )}

      <div className="list-column">
        {DEFAULT_COLUMN_ORDER.map((colKey, index) => (
          <ColumnConfig
            index={index}
            key={colKey}
            setActiveCol={setActiveCol}
            activeCol={activeCol}
            setConfig={setConfig}
            config={config}
            isWithEncrypt={isWithEncrypt}
            isAutoFocus={isAutoFocus && index === 0}
          />
        ))}
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <SortableContext
          items={columnOrder}
          strategy={horizontalListSortingStrategy}
          disabled={!setColumnOrder}
        >
          <div className="preview">
            {columnOrder.map((colKey) => (
              <ColumnPreview
                key={colKey}
                colKey={colKey}
                isDraggable={Boolean(setColumnOrder)}
                setActiveCol={setActiveCol}
                activeCol={activeCol}
                config={config}
              />
            ))}
          </div>
        </SortableContext>

        <DragOverlay>
          {draggingColKey && (
            <ColumnPreview
              colKey={draggingColKey}
              isDraggable
              setActiveCol={setActiveCol}
              activeCol={activeCol}
              config={config}
            />
          )}
        </DragOverlay>
      </DndContext>

      {setColumnOrder && (
        <PreviewFooter>
          <span className="hint">{translate("campaign.columnOrderHint")}</span>
          <Tooltip title={translate("campaign.resetColumnOrder")}>
            <span
              className="reset-btn icon-motion"
              onClick={() => setColumnOrder(DEFAULT_COLUMN_ORDER)}
            >
              <ReloadIcon width={13} height={13} />
            </span>
          </Tooltip>
        </PreviewFooter>
      )}
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    showResourceHelpAlert: state?.Preference?.showResourceHelpAlert,
  }),
  {
    actSetShouldShowResourceHelpAlert,
  },
)(ColumnEditor);
