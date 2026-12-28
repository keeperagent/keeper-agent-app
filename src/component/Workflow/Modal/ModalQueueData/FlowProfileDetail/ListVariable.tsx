import { Fragment } from "react";
import _ from "lodash";
import { IWorkflowVariable } from "@/electron/type";
import Variable from "./Variable";

type IProps = {
  listVariable: IWorkflowVariable[];
  hideLabel?: boolean;
};

const ListVariable = ({ listVariable, hideLabel }: IProps) => {
  const sortedListVariable = _.sortBy(
    listVariable,
    (variable: IWorkflowVariable) => variable?.variable,
  );

  return (
    <Fragment>
      {sortedListVariable.map((variable: IWorkflowVariable, index: number) => (
        <Variable variable={variable} key={index} hideLabel={hideLabel} />
      ))}
    </Fragment>
  );
};

export default ListVariable;
