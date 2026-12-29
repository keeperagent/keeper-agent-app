import { useLayoutEffect, useRef, useState } from "react";
import { IWalletActivity } from "@/electron/type";
import TradeItem from "../TradeItem";
import {
  LEAVE_DURATION,
  playAppear,
  playDrop,
  playLeave,
  playMove,
} from "../animation";

type IProps = {
  listTrade: IWalletActivity[];
};

// mounted again for other wallets, so only trades that really are new get the glow
const TradeList = (props: IProps) => {
  const { listTrade } = props;
  const [listLeavingTrade, setListLeavingTrade] = useState<IWalletActivity[]>(
    [],
  );
  const listRef = useRef<HTMLDivElement>(null);
  const lastListTradeRef = useRef<IWalletActivity[]>([]);
  // the place of each trade in the list, in px from the top
  const mapTopRef = useRef<Map<number, number>>(new Map());

  const getItem = (tradeId?: number) =>
    listRef.current?.querySelector<HTMLElement>(`[data-trade-id="${tradeId}"]`);

  useLayoutEffect(() => {
    const mapLastTop = mapTopRef.current;
    const isFirstTime = mapLastTop.size === 0;
    const isScrolled = (listRef.current?.scrollTop || 0) > 0;
    const listNewTrade = listTrade.filter(
      (trade) => !mapLastTop.has(trade.id!),
    );
    const mapTop = new Map<number, number>();

    listTrade.forEach((trade, index) => {
      const item = getItem(trade.id);
      if (!item) {
        return;
      }
      const top = item.offsetTop;
      const lastTop = mapLastTop.get(trade.id!);
      mapTop.set(trade.id!, top);

      if (isFirstTime) {
        playAppear(item, index);
      } else if (lastTop === undefined) {
        // the newest trade is on top, so it comes in last
        playDrop(item, listNewTrade.length - 1 - listNewTrade.indexOf(trade));
      } else if (lastTop !== top && !isScrolled) {
        // while scrolled, the browser already keeps the trades in place
        playMove(item, lastTop - top);
      }
    });

    const listLeaving = lastListTradeRef.current.filter(
      (trade) => !mapTop.has(trade.id!),
    );
    // the place of a leaving trade is needed once more, to move it from there
    listLeaving.forEach((trade) => {
      mapTop.set(trade.id!, mapLastTop.get(trade.id!) || 0);
    });
    mapTopRef.current = mapTop;
    lastListTradeRef.current = listTrade;

    if (listLeaving.length > 0) {
      setListLeavingTrade(listLeaving);
    }
  }, [listTrade]);

  useLayoutEffect(() => {
    if (listLeavingTrade.length === 0) {
      return;
    }
    listLeavingTrade.forEach((trade) => {
      const item = getItem(trade.id);
      if (item) {
        playLeave(
          item,
          (mapTopRef.current.get(trade.id!) || 0) - item.offsetTop,
        );
      }
      mapTopRef.current.delete(trade.id!);
    });

    const timer = setTimeout(() => setListLeavingTrade([]), LEAVE_DURATION);
    return () => clearTimeout(timer);
  }, [listLeavingTrade]);

  // a trade can come back, for example when the clock of the computer changes
  const listLeaving = listLeavingTrade.filter(
    (leavingTrade) => !listTrade.some((trade) => trade.id === leavingTrade.id),
  );

  return (
    <div className="list-trade" ref={listRef}>
      {[...listTrade, ...listLeaving].map((trade) => (
        <div key={trade.id} className="trade-item" data-trade-id={trade.id}>
          <TradeItem trade={trade} />
        </div>
      ))}
    </div>
  );
};

export default TradeList;
