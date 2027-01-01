import EmptyText from "@/component/EmptyText";
import { useTranslation } from "@/hook";

// Shown in a table in place of a value that is not unlocked yet
const EncryptedText = () => {
  const { translate } = useTranslation();
  return <EmptyText text={translate("encrypted")} />;
};

export default EncryptedText;
