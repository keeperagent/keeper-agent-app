import { useState } from "react";
import { LogoImage, LogoWrapper } from "./style";

type IProps = {
  symbol: string;
  logo?: string;
  size?: string;
};

const setLoadedLogo = new Set<string>();

const getHue = (symbol: string): number => {
  const hash = Array.from(symbol).reduce(
    (total, letter) => (total * 31 + letter.charCodeAt(0)) % 360,
    0,
  );
  return (hash * 137) % 360;
};

// the logo of a token. Its first letter while the logo is loading, or when there is no logo
const TokenLogo = (props: IProps) => {
  const { symbol, logo, size = "1.8rem" } = props;
  const [currentLogo, setCurrentLogo] = useState("");
  const [brokenLogo, setBrokenLogo] = useState("");

  const isLoaded =
    Boolean(logo) && (logo === currentLogo || setLoadedLogo.has(logo!));
  const hasImage = Boolean(logo) && logo !== brokenLogo;

  const onLoadImage = () => {
    setLoadedLogo.add(logo!);
    setCurrentLogo(logo!);
  };

  return (
    <LogoWrapper
      $size={size}
      $hue={getHue(symbol)}
      $isLetter={!hasImage || !isLoaded}
    >
      {hasImage && (
        <LogoImage
          src={logo}
          alt=""
          $isShown={isLoaded}
          onLoad={onLoadImage}
          onError={() => setBrokenLogo(logo!)}
        />
      )}
      {(!hasImage || !isLoaded) && symbol.charAt(0).toUpperCase()}
    </LogoWrapper>
  );
};

export default TokenLogo;
