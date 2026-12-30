import styled from "styled-components";

const LogoImage = styled.img<{ $isShown: boolean }>`
  display: ${({ $isShown }) => ($isShown ? "block" : "none")};
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const LogoWrapper = styled.span<{
  $size: string;
  $hue: number;
  $isLetter: boolean;
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${({ $size }) => $size};
  height: ${({ $size }) => $size};
  flex-shrink: 0;
  border-radius: 50%;
  overflow: hidden;
  font-size: ${({ $size }) => `calc(${$size} * 0.55)`};
  font-weight: 600;
  color: ${({ $hue }) => `hsl(${$hue}, 55%, 58%)`};
  background: ${({ $hue, $isLetter }) =>
    $isLetter ? `hsla(${$hue}, 55%, 50%, 0.2)` : "transparent"};
`;

export { LogoImage, LogoWrapper };
