import { useMemo } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { COLORS } from "@/config/constant";
import { ColumnPreviewWrapper } from "./style";
import { IColumnConfig } from "../util";

type IColumnPreviewProps = {
  colKey: string; // example: "col1"
  isDraggable: boolean;
  activeCol: string | null;
  setActiveCol: (value: string | null) => void;
  config: IColumnConfig;
};

const ColumnPreview = (props: IColumnPreviewProps) => {
  const { colKey, isDraggable, activeCol, setActiveCol, config } = props;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: colKey });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const colNumber = parseInt(colKey.replace("col", ""), 10);
  const variableFieldName = `${colKey}Variable`;
  const labelFieldName = `${colKey}Label`;

  const isValid = useMemo(() => {
    return config?.[variableFieldName] && config?.[labelFieldName];
  }, [config, variableFieldName, labelFieldName]);

  const color = useMemo(() => {
    return COLORS[(colNumber - 1) % COLORS.length];
  }, [colNumber]);

  const isActive = useMemo(() => {
    return activeCol === colKey;
  }, [colKey, activeCol]);

  const onClick = () => {
    setActiveCol(activeCol !== colKey ? colKey : null);
  };

  return (
    <ColumnPreviewWrapper
      ref={setNodeRef}
      style={style}
      className={`${isActive ? "active" : ""} ${isDraggable ? "draggable" : ""}`}
      onClick={onClick}
      {...(isDraggable ? attributes : {})}
    >
      <div
        className="valid"
        style={{
          backgroundColor: isValid ? "var(--color-success)" : "transparent",
        }}
      ></div>

      <div
        className="label"
        style={{ background: color, opacity: isValid || isActive ? 1 : 0.5 }}
        {...(isDraggable ? listeners : {})}
      >
        {colNumber}
      </div>

      <div className="grid" {...(isDraggable ? listeners : {})}>
        <div className="horizon-line" />
        <div className="horizon-line" />
        <div className="horizon-line" />
        <div className="horizon-line" />
        <div className="horizon-line" />
      </div>

      <div
        className="invalid"
        style={{
          backgroundColor: !isValid ? "var(--color-error)" : "transparent",
        }}
      ></div>
    </ColumnPreviewWrapper>
  );
};

export default ColumnPreview;
