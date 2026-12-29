import { useState } from "react";
import { LetterLogo, LogoImage } from "./style";

type IProps = {
  symbol: string;
  logo?: string;
  size?: string;
};

// the same symbol always gives the same color
const getHue = (symbol: string): number => {
  const hash = Array.from(symbol).reduce(
    (total, letter) => (total * 31 + letter.charCodeAt(0)) % 360,
    0,
  );
  // short names give numbers close to each other, this moves their colors apart
  return (hash * 137) % 360;
};

// the logo of a token, or its first letter when there is no logo or the link is broken
const TokenLogo = (props: IProps) => {
  const { symbol, logo, size = "1.8rem" } = props;
  const [brokenLogo, setBrokenLogo] = useState("");

  if (logo && logo !== brokenLogo) {
    return (
      <LogoImage
        $size={size}
        src={logo}
        alt=""
        onError={() => setBrokenLogo(logo)}
      />
    );
  }

  return (
    <LetterLogo $size={size} $hue={getHue(symbol)}>
      {symbol.charAt(0).toUpperCase()}
    </LetterLogo>
  );
};

export default TokenLogo;
