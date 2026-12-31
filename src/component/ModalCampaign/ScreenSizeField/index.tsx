import { Fragment } from "react";
import { Form, InputNumber } from "antd";
import { useTranslation } from "@/hook";
import { TagOption } from "@/component";
import { FieldRow, OptionRow } from "../style";
import { getOptionStyle } from "../util";

type IProps = {
  isFullScreen: boolean;
  setFullScreen: (payload: boolean) => void;
};

const ScreenSizeField = (props: IProps) => {
  const { isFullScreen, setFullScreen } = props;
  const { translate } = useTranslation();

  return (
    <Fragment>
      <OptionRow>
        <TagOption
          content={translate("campaign.fullScreen")}
          checked={isFullScreen}
          onClick={() => setFullScreen(true)}
          style={getOptionStyle(isFullScreen)}
        />

        <TagOption
          content={translate("campaign.customScreenSize")}
          checked={!isFullScreen}
          onClick={() => setFullScreen(false)}
          style={getOptionStyle(!isFullScreen)}
        />
      </OptionRow>

      {!isFullScreen && (
        <FieldRow $totalColumn={2}>
          <Form.Item
            label={`${translate("campaign.windowWidth")}:`}
            name="windowWidth"
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <InputNumber
              placeholder={translate("campaign.windowWidthPlaceholder")}
              className="custom-input"
              size="large"
              style={{ width: "100%" }}
              min={1}
            />
          </Form.Item>

          <Form.Item
            label={`${translate("campaign.windowHeight")}:`}
            name="windowHeight"
            rules={[
              {
                required: true,
                message: translate("form.requiredField"),
              },
            ]}
          >
            <InputNumber
              placeholder={translate("campaign.windowHeightPlaceholder")}
              className="custom-input"
              size="large"
              style={{ width: "100%" }}
              min={1}
            />
          </Form.Item>
        </FieldRow>
      )}
    </Fragment>
  );
};

export default ScreenSizeField;
