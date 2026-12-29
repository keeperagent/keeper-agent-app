import { useLayoutEffect, useRef } from "react";
import { Tooltip } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import AnimatedNumber from "@/component/AnimatedNumber";
import TokenLogo from "@/component/TokenLogo";
import { ITokenBalance } from "../../type";
import { playCoinPop, playMove, playTint } from "../../animation";
import {
  USD_FORMAT_OPTION,
  formatFullAmount,
  formatTokenAmount,
} from "../../util";

const COIN_STEP = 60; // ms

type ILastBalance = {
  top: number; // the place in the list, in px from the top
  amount: number;
};

type IProps = {
  listToken: ITokenBalance[];
  chosenTokenAddress: string;
  onClickToken: (tokenAddress: string) => void;
};

const TokenList = (props: IProps) => {
  const { listToken, chosenTokenAddress, onClickToken } = props;
  const listRef = useRef<HTMLDivElement>(null);
  const mapLastBalanceRef = useRef<Map<string, ILastBalance>>(new Map());

  useLayoutEffect(() => {
    const mapLastBalance = mapLastBalanceRef.current;
    const isFirstTime = mapLastBalance.size === 0;
    const mapBalance = new Map<string, ILastBalance>();

    listToken.forEach((balance, index) => {
      const row = listRef.current?.children[index] as HTMLElement | undefined;
      if (!row) {
        return;
      }
      const top = row.offsetTop;
      const amount = Number(balance.amount) || 0;
      const lastBalance = mapLastBalance.get(balance.tokenAddress);
      mapBalance.set(balance.tokenAddress, { top, amount });

      if (isFirstTime || !lastBalance) {
        const logo = row.querySelector(".line")?.firstElementChild;
        playCoinPop(logo, isFirstTime ? index * COIN_STEP : 0);
        return;
      }
      if (lastBalance.top !== top) {
        playMove(row, lastBalance.top - top);
      }
      // only a new amount gets a color, a new price just rolls the number
      if (lastBalance.amount !== amount) {
        playTint(row.querySelector(".value"), amount > lastBalance.amount);
      }
    });

    mapLastBalanceRef.current = mapBalance;
  }, [listToken]);

  return (
    <div className="list-token" ref={listRef}>
      {listToken.map((balance) => {
        const shortAmount = formatTokenAmount(balance.amount);
        const fullAmount = formatFullAmount(balance.amount);
        const isChosen = balance.tokenAddress === chosenTokenAddress;

        return (
          <div
            key={balance.tokenAddress}
            className={isChosen ? "row link token active" : "row link token"}
            onClick={() => onClickToken(balance.tokenAddress)}
          >
            <div className="line">
              <TokenLogo symbol={balance.symbol} logo={balance.logo} />

              <span className="name">
                {balance.symbol}
                <Tooltip title={shortAmount === fullAmount ? "" : fullAmount}>
                  <span className="amount">{shortAmount}</span>
                </Tooltip>
                {isChosen && <CheckOutlined className="check" />}
              </span>

              <span className="value">
                <AnimatedNumber
                  value={balance.usdValue}
                  format={USD_FORMAT_OPTION}
                />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default TokenList;
