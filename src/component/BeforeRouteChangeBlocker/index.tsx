import { useLeaveGuard } from "./useLeaveGuard";

interface IProps {
  children: JSX.Element;
  onClick: () => void;
}

const BeforeRouteChangeBlocker = ({ children, onClick }: IProps) => {
  const leavePage = useLeaveGuard();

  return <span onClick={() => leavePage(onClick)}>{children}</span>;
};

export default BeforeRouteChangeBlocker;
