import { useEffect, useState } from "react";
import { connect } from "react-redux";
import { Button, Collapse, Input, message } from "antd";
import { RootState } from "@/redux/store";
import { IPreference } from "@/electron/type";
import {
  useCheckDeviceType,
  useTranslation,
  useUpdatePreference,
} from "@/hook";
import { Wrapper } from "./style";

type IProps = {
  preference: IPreference | null;
};

const CustomChromePath = (props: IProps) => {
  const { preference } = props;
  const { translate } = useTranslation();
  const [customChromePath, setCustomChromePath] = useState("");
  const { updatePreference } = useUpdatePreference();
  const { isWindow } = useCheckDeviceType();

  useEffect(() => {
    setCustomChromePath(preference?.customChromePath || "");
  }, [preference]);

  const onChangeCustomChromePath = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setCustomChromePath(event?.target?.value);
  };

  const onUpdateCustomChromePath = async () => {
    await updatePreference({
      id: preference?.id,
      customChromePath,
    });

    if (customChromePath) {
      message.success(translate("home.notiUseCustomChromePath"));
    } else {
      message.info(translate("home.notiUseChromium"));
    }
  };

  const renderForm = () => (
    <div className="advanced">
      <Input
        size="middle"
        placeholder={
          isWindow
            ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
            : "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        }
        className="custom-input"
        value={customChromePath}
        onChange={onChangeCustomChromePath}
      />

      <Button
        size="middle"
        style={{ marginLeft: "1rem" }}
        type="primary"
        onClick={onUpdateCustomChromePath}
      >
        {translate("save")}
      </Button>
    </div>
  );

  return (
    <Wrapper>
      <Collapse
        bordered={false}
        ghost
        items={[
          {
            label: translate("browser.customChromePath"),
            children: renderForm(),
          },
        ]}
        className="collapse"
      />
    </Wrapper>
  );
};

export default connect((state: RootState) => ({
  preference: state?.Preference?.preference,
}))(CustomChromePath);
