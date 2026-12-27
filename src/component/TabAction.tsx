import { ReactNode } from "react";
import { createPortal } from "react-dom";

type IProps = {
  container: HTMLElement | null;
  children: ReactNode;
};

const TabAction = (props: IProps) => {
  const { container, children } = props;

  if (!container) {
    return null;
  }

  return createPortal(children, container);
};

export default TabAction;
