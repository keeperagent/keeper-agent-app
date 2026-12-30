import { ReactNode, useEffect, useRef, useState } from "react";
import SidePanel from "../SidePanel";
import { useSidePanelData } from "../SidePanel/useSidePanelData";
import { Wrapper } from "./style";

const MIN_WIDTH_WITH_SIDE_PANEL = 1130;

type IProps = {
  encryptKey: string;
  children: ReactNode;
};

const ChatLayout = (props: IProps) => {
  const { children, encryptKey } = props;
  const sidePanelData = useSidePanelData(encryptKey);
  const hasContent =
    Boolean(sidePanelData.balance) || sidePanelData.listTrade.length > 0;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [hasEnoughRoom, setHasEnoughRoom] = useState(false);

  useEffect(() => {
    if (!wrapperRef.current) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setHasEnoughRoom(entry.contentRect.width >= MIN_WIDTH_WITH_SIDE_PANEL);
    });
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Wrapper ref={wrapperRef}>
      <div className="chat">{children}</div>
      {hasEnoughRoom && hasContent && <SidePanel data={sidePanelData} />}
    </Wrapper>
  );
};

export default ChatLayout;
