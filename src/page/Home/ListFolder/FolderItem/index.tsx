import { Fragment, useMemo } from "react";
import { Tooltip } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { IFolder } from "@/electron/type";
import { FOLDER_TYPE } from "@/config/constant";
import folderImg from "@/asset/folder.png";
import chromeImg from "@/asset/chrome.png";
import { formatByte, formatTime, trimText } from "@/service/util";
import { useTranslation } from "@/hook";
import { MESSAGE } from "@/electron/constant";
import { TooltipContent, Wrapper } from "./style";

type IProps = {
  folder: IFolder;
  isLightMode: boolean;
  type: string;
};

const MAX_NAME_LENGTH = 27;

const FolderItem = (props: IProps) => {
  const { folder, isLightMode, type } = props;
  const { translate, locale } = useTranslation();

  const onOpenFolder = () => {
    window?.electron?.send(MESSAGE.OPEN_FOLDER, {
      folderPath: folder?.path,
    });
  };

  const iconImg = useMemo(() => {
    if (type === FOLDER_TYPE.BROWSER) {
      return chromeImg;
    }

    return folderImg;
  }, [type]);

  const profileTitle = folder?.profileName || folder?.campaignName;

  const renderTooltip = () => {
    if (folder?.isWithoutProfile) {
      return translate("folder.withoutProfile");
    }
    if (!profileTitle) {
      return null;
    }

    return (
      <TooltipContent>
        {folder?.profileName && (
          <Fragment>
            <span className="label">{translate("profile.profile")}</span>
            <span className="value">{folder.profileName}</span>
          </Fragment>
        )}
        <span className="label">{translate("sidebar.campaign")}</span>
        <span className="value">{folder?.campaignName}</span>
        <span className="label">{translate("folder.folder")}</span>
        <span className="value folder-name">{folder?.name}</span>
      </TooltipContent>
    );
  };

  return (
    <Tooltip title={renderTooltip()} styles={{ root: { maxWidth: "40rem" } }}>
      <Wrapper
        className={!isLightMode ? "dark-mode" : ""}
        onClick={onOpenFolder}
      >
        <img src={iconImg} alt="" />

        <div className="detail">
          <div className="name">
            {profileTitle || trimText(folder?.name, MAX_NAME_LENGTH)}
            {folder?.profileName && folder?.campaignName && (
              <span className="campaign"> · {folder.campaignName}</span>
            )}
          </div>
          <div className="statistic">
            <div className="last-edit">
              Last edit: {formatTime(folder?.lastEdit, locale)}
            </div>

            <div className="size">{formatByte(folder?.size)}</div>
          </div>
        </div>
      </Wrapper>
    </Tooltip>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode,
  }),
  {},
)(FolderItem);
