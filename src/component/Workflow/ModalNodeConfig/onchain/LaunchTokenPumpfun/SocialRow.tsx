import { Form, FormInstance } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";
import VariableField from "../OnchainForm/VariableField";

type IProps = {
  form: FormInstance;
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
};

const SocialRow = (props: IProps) => {
  const { form, isOpen, setOpen } = props;
  const { translate } = useTranslation();
  const twitter = Form.useWatch("twitter", form);
  const telegram = Form.useWatch("telegram", form);
  const website = Form.useWatch("website", form);

  // Example: "Twitter · Website"
  const getSummary = () => {
    const listName: string[] = [];
    if (twitter) {
      listName.push("Twitter");
    }
    if (telegram) {
      listName.push("Telegram");
    }
    if (website) {
      listName.push("Website");
    }
    return listName.join(" · ") || translate("workflow.none");
  };

  return (
    <SectionCard
      title={translate("workflow.socialLink")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <VariableField
        form={form}
        name="twitter"
        label="Twitter"
        placeholder={translate("workflow.twitterUrlPlaceholder")}
      />
      <VariableField
        form={form}
        name="telegram"
        label="Telegram"
        placeholder={translate("workflow.telegramUrlPlaceholder")}
      />
      <VariableField
        form={form}
        name="website"
        label="Website"
        placeholder={translate("workflow.websiteUrlPlaceholder")}
      />
    </SectionCard>
  );
};

export default SocialRow;
