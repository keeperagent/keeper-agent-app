import { IIconProps } from "./index";

const FilterIcon = (props: IIconProps) => {
  const { width = 512, height = 512, className = "" } = props;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={width}
      height={height}
      className={`icon-filter ${className}`}
    >
      <path
        d="M3 3h18l-7 8.5V18l-4 3v-9.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default FilterIcon;
