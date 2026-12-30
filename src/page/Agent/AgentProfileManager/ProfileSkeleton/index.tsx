import { Button } from "antd";
import { SearchInput } from "@/component/Input";
import { useTranslation } from "@/hook/useTranslation";
import ProfileCardSkeleton from "./ProfileCardSkeleton";
import { PageWrapper } from "./style";

const ProfileSkeleton = () => {
  const { translate } = useTranslation();

  return (
    <PageWrapper>
      <div className="header">
        <div className="header-search">
          <SearchInput
            value=""
            onChange={undefined}
            placeholder={translate("button.search")}
            style={{ width: "100%" }}
          />
        </div>

        <Button className="header-add-btn" type="primary">
          {translate("agent.addProfile")}
        </Button>
      </div>

      <div className="card-grid">
        <ProfileCardSkeleton />
      </div>
    </PageWrapper>
  );
};

export default ProfileSkeleton;
