import dayjs from "dayjs";

type IProps = {
  listDay: { date: number; value: number }[];
  formatValue?: (value: number) => string;
};

// one bar per day, the tooltip shows e.g. "24/12: 15"
const DayBars = (props: IProps) => {
  const { listDay, formatValue = String } = props;
  const maxValue = Math.max(1, ...listDay.map((day) => day.value));

  return (
    <div className="bars dense">
      {listDay.map((day) => (
        <div
          key={day.date}
          className="bar"
          title={`${dayjs(day.date).format("DD/MM")}: ${formatValue(day.value)}`}
        >
          {day.value > 0 ? (
            <span
              className="total"
              style={{ height: `${(day.value / maxValue) * 100}%` }}
            />
          ) : (
            <span className="empty-bar" />
          )}
        </div>
      ))}
    </div>
  );
};

export default DayBars;
