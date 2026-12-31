import { ReactNode } from "react";
import { Popover } from "antd";
import { EyeOpenIcon } from "@/component/Icon";
import { IconButtonWrapper } from "@/component/Button/IconButton/style";
import { useTranslation } from "@/hook";
import { PopupContentWrapper } from "./style";

type IProps = {
  children: ReactNode; // created again each time the popup opens
};

const FlowProfileDetail = ({ children }: IProps) => {
  const { translate } = useTranslation();

  return (
    <Popover
      content={<PopupContentWrapper>{children}</PopupContentWrapper>}
      placement="top"
      title={translate("profile.profileInfo")}
      zIndex={3}
      destroyOnHidden={true}
    >
      <IconButtonWrapper
        type="button"
        className="icon-motion"
        aria-label={translate("profile.profileInfo")}
      >
        <EyeOpenIcon color="currentColor" />
      </IconButtonWrapper>
    </Popover>
  );
};

export default FlowProfileDetail;
