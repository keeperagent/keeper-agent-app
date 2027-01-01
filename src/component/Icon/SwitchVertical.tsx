import { IIconProps } from "./index";

const SwitchVerticalIcon = (props: IIconProps) => {
  const {
    color = "currentColor",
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
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 4v16M4 8l4-4 4 4" />
      <path d="M16 20V4M20 16l-4 4-4-4" />
    </svg>
  );
};

export default SwitchVerticalIcon;
