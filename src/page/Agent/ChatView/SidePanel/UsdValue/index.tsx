import { Fragment } from "react";
import AnimatedNumber from "@/component/AnimatedNumber";
import { EMPTY_STRING } from "@/config/constant";
import { USD_FORMAT_OPTION } from "../util";

type IProps = {
  value: number | null;
};

const UsdValue = (props: IProps) => {
  const { value } = props;
  if (value === null) {
    return <Fragment>{EMPTY_STRING}</Fragment>;
  }

  return <AnimatedNumber value={value} format={USD_FORMAT_OPTION} />;
};

export default UsdValue;
