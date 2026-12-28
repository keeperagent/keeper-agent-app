import { Popover } from "antd";
import { CHAIN_TYPE, PORTFOLIO_APP } from "@/electron/constant";
import { IWalletCount } from "@/electron/type";
import { useTranslation } from "@/hook";
import { LOCALE } from "@/language";
import { getChainConfig } from "@/service/util";
import { ChainList } from "./style";

const MAX_CHAIN_ON_CARD = 2;

const CHAIN_BY_PORTFOLIO_APP: Record<
  string,
  { name: string; className: string; chainType: CHAIN_TYPE }
> = {
  [PORTFOLIO_APP.DEBANK]: {
    name: "EVM",
    className: "chain-evm",
    chainType: CHAIN_TYPE.EVM,
  },
  [PORTFOLIO_APP.SOL_SCAN]: {
    name: "Solana",
    className: "chain-solana",
    chainType: CHAIN_TYPE.SOLANA,
  },
  [PORTFOLIO_APP.SUI_VISION]: {
    name: "Sui",
    className: "chain-sui",
    chainType: CHAIN_TYPE.SUI,
  },
  [PORTFOLIO_APP.APTOS_EXPLORER]: {
    name: "Aptos",
    className: "chain-aptos",
    chainType: CHAIN_TYPE.APTOS,
  },
};

const LIST_CHAIN_CONFIG = getChainConfig(LOCALE.EN);

// the chain logo, or a grey dot for wallets without a known chain
const renderChainMark = (chainType?: CHAIN_TYPE) => {
  const chainConfig = LIST_CHAIN_CONFIG.find(
    (config) => config.key === chainType,
  );
  if (!chainConfig) {
    return <span className="dot chain-other" />;
  }
  return <img src={chainConfig.image} alt="" className="logo" />;
};

type IProps = {
  listChain: IWalletCount["listChain"];
};

// the share of each chain as one colored bar
const ChainBar = (props: IProps) => {
  const { listChain } = props;

  return (
    <div className="ratio">
      {listChain.map((chain) => (
        <span
          key={chain.portfolioApp}
          className={
            CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.className ||
            "chain-other"
          }
          style={{ flexGrow: chain.total }}
        />
      ))}
    </div>
  );
};

// the 2 biggest chains, e.g. "610 Solana  108 EVM  +2", the popover lists all of them
const ChainSummary = (props: IProps) => {
  const { translate } = useTranslation();
  const listChain = props.listChain.map((chain) => ({
    key: chain.portfolioApp,
    total: chain.total,
    name:
      CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.name ||
      translate("wallet.stats.other"),
    chainType: CHAIN_BY_PORTFOLIO_APP[chain.portfolioApp]?.chainType,
  }));
  const totalWallet = listChain.reduce(
    (total, chain) => total + chain.total,
    0,
  );
  const hiddenChainCount = listChain.length - MAX_CHAIN_ON_CARD;

  const renderChainList = () => (
    <ChainList>
      {listChain.map((chain) => (
        <div key={chain.key} className="row">
          {renderChainMark(chain.chainType)}
          <span className="name">{chain.name}</span>
          <span>{chain.total.toLocaleString()}</span>
          <span className="percent">
            {Math.round((chain.total / totalWallet) * 100)}%
          </span>
        </div>
      ))}
    </ChainList>
  );

  return (
    <Popover content={renderChainList()} placement="bottomLeft">
      <div className="detail chains" tabIndex={0}>
        {listChain.slice(0, MAX_CHAIN_ON_CARD).map((chain) => (
          <span key={chain.key} className="chain">
            {renderChainMark(chain.chainType)}
            {chain.total.toLocaleString()} {chain.name}
          </span>
        ))}
        {hiddenChainCount > 0 && <span>+{hiddenChainCount} ▾</span>}
      </div>
    </Popover>
  );
};

export { ChainBar, ChainSummary };
