import { useLayoutEffect, useRef } from "react";
import { Tooltip } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import TokenLogo from "@/component/TokenLogo";
import { ITokenBalance } from "@/electron/type";
import UsdValue from "../../UsdValue";
import { playCoinPop, playMove, playTint } from "../../animation";
import { formatFullAmount, formatTokenAmount, getTokenLogo } from "../../util";

const COIN_STEP = 60; // ms

// EVM addresses can be written with big or small letters
const isSameAddress = (address: string, otherAddress: string): boolean =>
  address.startsWith("0x")
    ? address.toLowerCase() === otherAddress.trim().toLowerCase()
    : address === otherAddress.trim();

const getRowClass = (canChoose: boolean, isChosen: boolean): string => {
  if (isChosen) {
    return "row token link active";
  }
  return canChoose ? "row token link" : "row token";
};

type ILastBalance = {
  top: number; // the place in the list, in px from the top
  amount: number;
};

type IProps = {
  listToken: ITokenBalance[];
  isLoading: boolean;
  chosenTokenAddress: string;
  onClickToken: (tokenAddress: string) => void;
};

const TokenList = (props: IProps) => {
  const { listToken, isLoading, chosenTokenAddress, onClickToken } = props;
  const listRef = useRef<HTMLDivElement>(null);
  const wasLoadingRef = useRef(isLoading);
  const mapLastBalanceRef = useRef<Map<string, ILastBalance>>(new Map());

  useLayoutEffect(() => {
    const mapLastBalance = mapLastBalanceRef.current;
    const isFirstTime = mapLastBalance.size === 0;
    const wasLoading = wasLoadingRef.current;
    const mapBalance = new Map<string, ILastBalance>();

    listToken.forEach((balance, index) => {
      const row = listRef.current?.children[index] as HTMLElement | undefined;
      if (!row) {
        return;
      }
      const top = row.offsetTop;
      const amount = Number(balance.amount) || 0;
      const lastBalance = mapLastBalance.get(balance.id);
      mapBalance.set(balance.id, { top, amount });

      if (isFirstTime || !lastBalance) {
        const logo = row.querySelector(".line")?.firstElementChild;
        playCoinPop(logo, isFirstTime ? index * COIN_STEP : 0);
        return;
      }
      if (lastBalance.top !== top) {
        playMove(row, lastBalance.top - top);
      }
      // only a new amount gets a color, a new price just rolls the number
      if (!isLoading && !wasLoading && lastBalance.amount !== amount) {
        playTint(row.querySelector(".value"), amount > lastBalance.amount);
      }
    });

    mapLastBalanceRef.current = mapBalance;
    wasLoadingRef.current = isLoading;
  }, [listToken, isLoading]);

  return (
    <div className="list-token" ref={listRef}>
      {listToken.map((balance) => {
        const shortAmount = formatTokenAmount(balance.amount);
        const fullAmount = formatFullAmount(balance.amount);
        const canChoose = Boolean(balance.tokenAddress);
        const isChosen =
          canChoose && isSameAddress(balance.tokenAddress, chosenTokenAddress);

        return (
          <div
            key={balance.id}
            className={getRowClass(canChoose, isChosen)}
            onClick={
              canChoose ? () => onClickToken(balance.tokenAddress) : undefined
            }
          >
            <div className="line">
              <TokenLogo
                symbol={balance.symbol}
                logo={getTokenLogo(
                  balance.chainKey,
                  balance.tokenAddress || balance.id,
                )}
              />

              <span className="name">
                {balance.symbol}
                <Tooltip title={shortAmount === fullAmount ? "" : fullAmount}>
                  <span className="amount">{shortAmount}</span>
                </Tooltip>
                {isChosen && <CheckOutlined className="check" />}
              </span>

              <span className="value">
                <UsdValue value={balance.usdValue} />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default TokenList;
