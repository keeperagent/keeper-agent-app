import { IIconProps } from "./index";

// 3 circles, like the bubble chart it opens
const BubbleIcon = (props: IIconProps) => {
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
      className={className}
      fill="none"
      stroke={color}
      strokeWidth={2}
    >
      <circle cx="7.5" cy="7.5" r="6.5" />
      <circle cx="18.5" cy="15.5" r="4" />
      <circle cx="8" cy="20.5" r="2.5" />
    </svg>
  );
};

export default BubbleIcon;
