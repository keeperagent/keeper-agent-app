import { IIconProps } from "./index";

const SparkleIcon = (props: IIconProps) => {
  const {
    color = "currentColor",
    width = 16,
    height = 16,
    className = "",
    onClick,
  } = props;

  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 24 24"
      aria-hidden="true"
      onClick={onClick}
    >
      <path
        d="M12 2.5c.5 4.6 2.4 7 7 7.5-4.6.5-6.5 2.9-7 7.5-.5-4.6-2.4-7-7-7.5 4.6-.5 6.5-2.9 7-7.5Z"
        fill={color}
      />
      <path
        d="M19 15.5c.2 1.8 1 2.6 2.5 2.8-1.5.2-2.3 1-2.5 2.7-.2-1.7-1-2.5-2.5-2.7 1.5-.2 2.3-1 2.5-2.8Z"
        fill={color}
        opacity="0.8"
      />
    </svg>
  );
};

export default SparkleIcon;
