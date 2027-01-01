import { IAbiParameter } from "./contractAbi";

type IProps = {
  parameter: IAbiParameter;
  emptyName: string;
};

const ParameterName = (props: IProps) => {
  const { parameter, emptyName } = props;
  const name = parameter?.name || emptyName;

  return (
    <span className="value" title={`${name} (${parameter?.type})`}>
      <span className="name">{name}</span>
      <span className="type">{parameter?.type}</span>
    </span>
  );
};

export default ParameterName;
