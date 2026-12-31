import { IIconProps } from "./index";

const PauseIcon = (props: IIconProps) => {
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
      className={`icon-pause ${className}`}
      fill={color}
    >
      <rect x="4" y="2" width="5.5" height="20" rx="1.5" />
      <rect x="14.5" y="2" width="5.5" height="20" rx="1.5" />
    </svg>
  );
};

export default PauseIcon;
