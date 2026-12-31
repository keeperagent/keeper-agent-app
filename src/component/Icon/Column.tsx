import { IIconProps } from "./index";

// a table with a header and 3 columns
const ColumnIcon = (props: IIconProps) => {
  const {
    color = "#6e6b7b",
    width = 512,
    height = 512,
    className = "",
  } = props;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={width}
      height={height}
      className={`icon-column ${className}`}
      fill={color}
    >
      <path d="M5 0h14a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5ZM5 2a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V5a3 3 0 0 0-3-3H5Z" />
      <rect x="1.5" y="7" width="21" height="2" />
      <rect className="line" x="7.5" y="8.5" width="2" height="14" />
      <rect className="line" x="14.5" y="8.5" width="2" height="14" />
    </svg>
  );
};

export default ColumnIcon;
