import { useState } from "react";
import { Form, FormInstance, Input } from "antd";
import { useTranslation } from "@/hook";
import SectionCard from "@/component/SectionCard";

type IProps = {
  form: FormInstance;
};

const SourceRow = (props: IProps) => {
  const { form } = props;
  const { translate } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const includedSources = Form.useWatch("includedSources", form);
  const excludedSources = Form.useWatch("excludedSources", form);

  const getSummary = () => {
    const includedText = includedSources || translate("workflow.allDex");
    if (!excludedSources) {
      return includedText;
    }
    return `${includedText} · ${translate("workflow.exceptDex")} ${excludedSources}`;
  };

  return (
    <SectionCard
      title={translate("workflow.dexSource")}
      summary={getSummary()}
      isOpen={isOpen}
      setOpen={setOpen}
    >
      <Form.Item
        label={translate("workflow.includedDex")}
        name="includedSources"
        tooltip={translate("workflow.kyberIncludedDex")}
      >
        <Input
          size="large"
          className="custom-input"
          placeholder={translate("workflow.kyberIncludedDexPlaceholder")}
        />
      </Form.Item>

      <Form.Item
        label={translate("workflow.excludedDex")}
        name="excludedSources"
        tooltip={translate("workflow.kyberExcludedDex")}
      >
        <Input
          size="large"
          className="custom-input"
          placeholder={translate("workflow.kyberExcludedDexPlaceholder")}
        />
      </Form.Item>
    </SectionCard>
  );
};

export default SourceRow;
