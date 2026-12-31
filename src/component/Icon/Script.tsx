import { IIconProps } from "./index";

// https://www.flaticon.com/search?word=chart%20tree&weight=regular&corner=rounded&type=uicon

const ScriptIcon = (props: IIconProps) => {
  const {
    color = "#6e6b7b",
    width = 512,
    height = 512,
    className = "",
    onClick,
  } = props;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={width}
      height={height}
      className={`icon-script ${className}`}
      fill={color}
      onClick={onClick}
    >
      <path d="M21.736 16.4A5.009 5.009 0 0 0 17 13H13V11.5H11V13H7a5.009 5.009 0 0 0-4.736 3.4L4.711 16.066A3 3 0 0 1 7 15h4v1.5h2V15h4a3 3 0 0 1 2.289 1.063z" />
      <path
        className="dot"
        d="M12 0a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"
      />
      <path
        className="dot"
        d="M4 16a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"
      />
      <path
        className="dot"
        d="M12 16a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"
      />
      <path
        className="dot"
        d="M20 16a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"
      />
    </svg>
  );
};

export default ScriptIcon;
