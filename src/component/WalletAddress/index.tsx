import { useState, ComponentType } from "react";
import { Tooltip, message, QRCode, Modal } from "antd";
import HighlighterLib, { HighlighterProps } from "react-highlight-words";
import copy from "copy-to-clipboard";
import { CopyIcon, QRCodeIcon, CheckIcon } from "@/component/Icon";
import EncryptedText from "@/component/EncryptedText";
import { isEncryptedText } from "@/electron/encryptedText";
import { useTranslation } from "@/hook";
import { WalletAddressWrapper, QRCodeWrapper } from "./style";
import { removeSpecialCharacter } from "../Workflow/Panel/util";

const Highlighter = HighlighterLib as ComponentType<HighlighterProps>;

type IWalletAddressProps = {
  address: string;
  searchText?: string;
  hideQRCode?: boolean;
  trim?: boolean;
};

const ellipsisAddress = (address: string, headLength = 6, tailLength = 4) =>
  address.length > headLength + tailLength + 3
    ? `${address.slice(0, headLength)}...${address.slice(-tailLength)}`
    : address;

const WalletAddress = (props: IWalletAddressProps) => {
  const { address, searchText = "", hideQRCode, trim } = props;
  const displayAddress = trim ? ellipsisAddress(address) : address;
  const { translate } = useTranslation();
  const [isModalOpen, setModalOpen] = useState(false);
  const [isCopied, setCopied] = useState(false);

  const onCopy = () => {
    copy(address);
    message.success(translate("copied"));
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 1500);
  };

  const onToggleModal = () => {
    setModalOpen(!isModalOpen);
  };

  if (isEncryptedText(address)) {
    return <EncryptedText />;
  }

  return (
    <WalletAddressWrapper>
      <div className="text">
        <Highlighter
          textToHighlight={displayAddress}
          searchWords={[removeSpecialCharacter(searchText)]}
          highlightClassName="highlight"
        />
      </div>

      <div className="list-icon">
        <Tooltip title={translate("copy")} placement="top">
          {isCopied ? (
            <div className="icon copied">
              <CheckIcon />
            </div>
          ) : (
            <div className="icon icon-motion" onClick={onCopy}>
              <CopyIcon />
            </div>
          )}
        </Tooltip>

        {!hideQRCode && (
          <div className="icon" onClick={onToggleModal}>
            <QRCodeIcon color="#867ae9" />
          </div>
        )}
      </div>

      <Modal
        open={isModalOpen}
        footer={null}
        mask={{ closable: true }}
        onCancel={onToggleModal}
        width="50rem"
        title={translate("QRCode")}
      >
        <QRCodeWrapper>
          <div className="address">
            <div className="label">{translate("wallet.walletAddress")}:</div>
            <div>{address}</div>
          </div>
          <QRCode value={address} size={230} iconSize={60} />
        </QRCodeWrapper>
      </Modal>
    </WalletAddressWrapper>
  );
};

export default WalletAddress;
