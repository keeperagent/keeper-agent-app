import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Empty, Spin } from "antd";
import _ from "lodash";
import { DoubleRightArrowIcon } from "@/component/Icon";
import { IFolder } from "@/electron/type";
import { useTranslation } from "@/hook";
import { formatByte } from "@/service/util";
import { AnimatedNumber } from "@/component";
import { Wrapper } from "./style";
import FolderItem from "./FolderItem";
import FolderSkeleton from "./FolderSkeleton";
import BrowserDownload from "./BrowserDownload";
import CustomChromePath from "./CustomChromePath";

type IProps = {
  title: string;
  listData: IFolder[];
  totalData: number;
  totalSize: number;
  itemPerRow: number;
  loading: boolean;
  color: string;
  type: string;
  isBrowser?: boolean;
  onClickMore: () => void;
};

const ListFolder = (props: IProps) => {
  const {
    title,
    listData,
    itemPerRow,
    loading,
    totalData,
    totalSize,
    color,
    type,
    isBrowser,
    onClickMore,
  } = props;

  const { translate } = useTranslation();

  const [hasLoaded, setHasLoaded] = useState(false);
  const wasLoadingRef = useRef(false);

  useEffect(() => {
    if (wasLoadingRef.current && !loading) {
      setHasLoaded(true);
    }
    wasLoadingRef.current = loading;
  }, [loading]);

  const isEmpty = !listData?.length;
  const isFirstLoad = isEmpty && !hasLoaded;

  const folderSize = useMemo(() => {
    return formatByte(totalSize)?.split(" ");
  }, [totalSize]);

  return (
    <Wrapper>
      <div className="heading">
        <div className="color" style={{ backgroundColor: color }} />
        <div className="title">{title}</div>

        {totalData > 0 && (
          <div className="folder-statistic">
            <Badge status="success" />
            <div className="value">
              <AnimatedNumber value={totalData} />
              <span className="unit">folder{totalData > 1 ? "s" : ""}</span>
            </div>
          </div>
        )}

        {totalSize > 0 && (
          <div className="folder-statistic">
            <Badge status="processing" />
            <div className="value">
              <AnimatedNumber value={Number(folderSize?.[0])} />
              <span className="unit">{folderSize?.[1]}</span>
            </div>
          </div>
        )}

        <div className="more" onClick={onClickMore}>
          {translate("more")}
          <div className="icon">
            <DoubleRightArrowIcon color="#867ae9" />
          </div>
        </div>
      </div>

      {isBrowser && <BrowserDownload />}

      <Spin spinning={loading && !isEmpty}>
        <div className="list-folder">
          {isFirstLoad &&
            _.times(itemPerRow, (index) => (
              <div
                className="item"
                key={index}
                style={{ flexBasis: `${100 / itemPerRow}%` }}
              >
                <FolderSkeleton />
              </div>
            ))}

          {listData?.map((folder: IFolder, index: number) => (
            <div
              className="item"
              key={index}
              style={{ flexBasis: `${100 / itemPerRow}%` }}
            >
              <FolderItem folder={folder} type={type} />
            </div>
          ))}
        </div>
      </Spin>

      <div className="empty">{!isFirstLoad && isEmpty && <Empty />}</div>

      {isBrowser && <CustomChromePath />}
    </Wrapper>
  );
};

export default ListFolder;
