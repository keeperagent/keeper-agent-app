import { ReactNode } from "react";
import { Popover } from "antd";
import { AnimatedNumber } from "@/component";

type IProps = {
  label: string;
  value: number;
  total: number;
  detail: string;
  popover?: ReactNode; // opens when hovering the detail text
};

// a part of a total, e.g. 640 of 806 with a bar
const RatioCard = (props: IProps) => {
  const { label, value, total, detail, popover } = props;
  const rest = Math.max(0, total - value);

  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className="value">
        <AnimatedNumber value={value} />
        {total > 0 && (
          <div className="ratio">
            {value > 0 && <span className="used" style={{ flexGrow: value }} />}
            {rest > 0 && <span className="idle" style={{ flexGrow: rest }} />}
          </div>
        )}
      </div>

      {total > 0 && popover && (
        <Popover content={popover} placement="bottomLeft">
          <div className="detail" tabIndex={0}>
            {detail}
          </div>
        </Popover>
      )}

      {total > 0 && !popover && (
        <div className="detail" title={detail}>
          {detail}
        </div>
      )}
    </div>
  );
};

export default RatioCard;
