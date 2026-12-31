import { IIconProps } from "./index";

// https://www.flaticon.com/search?word=book&weight=regular+bold&corner=rounded&type=uicon

const BookIcon = (props: IIconProps) => {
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
      className={`icon-book ${className}`}
      fill={color}
    >
      <path
        className="page"
        d="M12.2 3.065H12A4 4 0 0 0 9.716 1.776L5.9 1.082A5 5 0 0 0 0 6V16.793a5 5 0 0 0 4.105 4.919l6.286 1.143A9 9 0 0 0 12 23h.2zM11 20.928c-.084-.012-.168-.026-.252-.041L4.463,19.745A3,3,0,0,1,2,16.793V6A3,3,0,0,1,5,3a3.081,3.081,0,0,1,.54.049l3.82.7A2,2,0,0,1,11,5.712Z"
      />
      <g transform="matrix(-1 0 0 1 24 0)">
        <path
          className="page"
          d="M12.2 3.065H12A4 4 0 0 0 9.716 1.776L5.9 1.082A5 5 0 0 0 0 6V16.793a5 5 0 0 0 4.105 4.919l6.286 1.143A9 9 0 0 0 12 23h.2zM11 20.928c-.084-.012-.168-.026-.252-.041L4.463,19.745A3,3,0,0,1,2,16.793V6A3,3,0,0,1,5,3a3.081,3.081,0,0,1,.54.049l3.82.7A2,2,0,0,1,11,5.712Z"
        />
      </g>
    </svg>
  );
};

export default BookIcon;
