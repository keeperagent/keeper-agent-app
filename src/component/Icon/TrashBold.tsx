import { IIconProps } from "./index";

// https://www.flaticon.com/search?word=trash&corner=rounded&type=uicon

const TrashIcon = (props: IIconProps) => {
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
      className={`icon-trash ${className}`}
      fill={color}
      onClick={onClick}
    >
      <path
        className="can"
        d="M2.765 5l1.392 14.479c.248 2.578 2.387 4.521 4.977 4.521h5.728c2.593 0 4.732-1.947 4.977-4.528L21.21 5zM16 17.5c0,.552-.447,1-1,1s-1-.448-1-1v-2c0-1.103-.897-2-2-2h-1.898l1.293,1.293c.391.391.391,1.024,0,1.414-.195.195-.451.293-.707.293s-.512-.098-.707-.293l-1.613-1.614c-1.154-1.154-1.154-3.032,0-4.187l1.613-1.614c.391-.391,1.023-.391,1.414,0,.391.39.391,1.023,0,1.414l-1.293,1.293h1.898c2.206,0,4,1.794,4,4v2Z"
        fillRule="evenodd"
      />
      <path
        className="lid"
        d="m22,4h-4.101c-.465-2.279-2.485-4-4.899-4h-2c-2.414,0-4.435,1.721-4.899,4H2c-.553,0-1,.448-1,1s.447,1,1,1h20c.553,0,1-.448,1-1s-.447-1-1-1ZM11 2h2c1.304,0,2.415.836,2.828,2h-7.656c.413-1.164,1.524-2,2.828-2Z"
      />
    </svg>
  );
};

export default TrashIcon;
