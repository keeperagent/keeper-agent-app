import { connect } from "react-redux";
import SkeletonBar from "@/component/SkeletonBar";
import { RootState } from "@/redux/store";
import { Wrapper } from "./style";

type IProps = {
  isLightMode: boolean;
};

const FolderSkeleton = (props: IProps) => {
  const { isLightMode } = props;

  return (
    <Wrapper className={!isLightMode ? "dark-mode" : ""}>
      <SkeletonBar className="icon" />

      <div className="detail">
        <SkeletonBar className="name" />
        <SkeletonBar className="last-edit" />
      </div>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode,
  }),
  {},
)(FolderSkeleton);
