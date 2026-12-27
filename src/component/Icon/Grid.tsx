import { IIconProps } from "./index";

const GridIcon = (props: IIconProps) => {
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
      fill={color}
    >
      <rect x="1" y="1" width="9.5" height="9.5" rx="2.5" />
      <rect x="13.5" y="1" width="9.5" height="9.5" rx="2.5" />
      <rect x="1" y="13.5" width="9.5" height="9.5" rx="2.5" />
      <rect x="13.5" y="13.5" width="9.5" height="9.5" rx="2.5" />
    </svg>
  );
};

export default GridIcon;
