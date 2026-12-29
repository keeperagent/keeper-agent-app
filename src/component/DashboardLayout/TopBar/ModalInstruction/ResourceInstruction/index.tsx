import { useMemo } from "react";
import { connect } from "react-redux";
import { CheckIcon } from "@/component/Icon";
import resourceEnLightImg from "@/asset/resource-en-light.png";
import resourceEnDarkImg from "@/asset/resource-en-dark.png";
import { RootState } from "@/redux/store";
import { useCreateSampleFile, useTranslation } from "@/hook";
import { NUMBER_OF_COLUMN, SAMPLE_FILE_TYPE } from "@/electron/constant";
import HoverLink from "@/component/HoverLink";
import { LOCALE } from "@/language";
import { Wrapper } from "./style";

type IProps = {
  isLightMode: boolean;
};

const ResourceInstruction = (props: IProps) => {
  const { isLightMode } = props;
  const { locale } = useTranslation();
  const { createSampleFile } = useCreateSampleFile();

  const img = useMemo(() => {
    if (isLightMode) {
      return locale === LOCALE.EN ? resourceEnLightImg : resourceEnLightImg;
    }

    return locale === LOCALE.EN ? resourceEnDarkImg : resourceEnDarkImg;
  }, [isLightMode, locale]);

  const enContent = () => (
    <Wrapper>
      <div className="item">
        <span className="highlight-text bold">Resources</span> are where you
        keep Twitter accounts or any other data. You can import them from an
        Excel file. Like <span className="highlight-text bold">Wallets</span>,
        resources are used to create the profiles that run your workflows.
      </div>

      <div className="item" style={{ marginTop: "1rem" }}>
        A resource group can have up to {NUMBER_OF_COLUMN} columns, but most
        need only 2 or 3. Download the sample file
        <HoverLink
          prefixString=""
          postString=""
          textLink="here"
          onClick={() => createSampleFile(SAMPLE_FILE_TYPE.RESOURCE)}
        />{" "}
        and keep the column names as they are.
      </div>

      <div className="image">
        <img src={img} alt="" />
      </div>

      <div className="item" style={{ marginTop: "1rem" }}>
        Each type of resource will have different information, and you need to
        configure it depending on each situation. The system only retrieves data
        from columns that are fully configured{" "}
        <span className="highlight-text bold">Variable name</span> and{" "}
        <span className="highlight-text bold">Label</span>.
      </div>

      <div
        className="item"
        style={{ display: "flex", alignItems: "center", marginTop: "1rem" }}
      >
        <span>Columns with valid configuration are marked with</span>
        <span className="icon">
          <CheckIcon color="var(--color-success)" />
        </span>
      </div>

      <div className="item" style={{ marginTop: "1rem" }}>
        For example: To import a list of Twitter accounts, you need to fill in
        Twitter account information according to the Excel template file. In
        case each Twitter account you import has 2 pieces of information:{" "}
        <span className="highlight-text bold">Username</span> and{" "}
        <span className="highlight-text bold">Password</span> then you only need
        to configure the first 2 columns. The 2 columns will be configured as
        follows:
        <div className="list" style={{ marginTop: "0.5rem" }}>
          1. <span className="bold">Column 1</span>: Variable name:{" "}
          <span className="bold">TWITTER_USERNAME</span>, Label:{" "}
          <span className="bold">Username</span>
        </div>
        <div className="list">
          2. <span className="bold">Column 2</span>: Variable name:{" "}
          <span className="bold">TWITTER_PASSWORD</span>, Label:{" "}
          <span className="bold">Password</span>
        </div>
      </div>
    </Wrapper>
  );

  return locale === LOCALE.EN ? enContent() : enContent();
};

export default connect(
  (state: RootState) => ({
    isLightMode: state?.Layout?.isLightMode,
  }),
  {},
)(ResourceInstruction);
