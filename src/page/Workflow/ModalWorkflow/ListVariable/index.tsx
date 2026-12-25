import { IWorkflowVariable } from "@/electron/type";
import { Wrapper } from "./style";
import Variable from "./Variable";

type IProps = {
  onChangeVariable: (variable: IWorkflowVariable, index: number) => void;
  onAddVariable: (index: number) => void;
  onRemoveVariable: (index: number) => void;
  listVariable: IWorkflowVariable[];
};

const ListVariable = (props: IProps) => {
  const { onChangeVariable, onAddVariable, onRemoveVariable, listVariable } =
    props;

  return (
    <Wrapper
      style={{
        overflowY: listVariable?.length > 2 ? "auto" : "hidden",
      }}
    >
      {listVariable.map((variable, index) => (
        <Variable
          key={index}
          index={index}
          variable={variable}
          onChangeVariable={onChangeVariable}
          onAddVariable={onAddVariable}
          onRemoveVariable={onRemoveVariable}
        />
      ))}
    </Wrapper>
  );
};

export default ListVariable;
