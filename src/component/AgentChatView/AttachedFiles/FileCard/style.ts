import styled, { keyframes } from "styled-components";
import { ITheme } from "@/style/theme";

const fadeIn = keyframes`
  from {
    opacity: 0;
  }
`;

// like an instant photo: blurry first, then sharp
const develop = keyframes`
  from {
    filter: blur(8px) brightness(1.6);
  }
`;

// the place of the card in the row. The card moves on its own, see animation.ts
const Wrapper = styled.div`
  position: relative;
  z-index: 1;
  height: 4.8rem;
  max-width: 100%;
  flex-shrink: 0;

  &.image {
    width: 4.8rem;
  }

  &.file {
    width: 22rem;
  }

  &.removing {
    pointer-events: none;
  }

  .card {
    position: relative;
    width: 100%;
    height: 4.8rem;
    overflow: hidden;
    border-radius: 0.8rem;
    border: 1px solid
      ${({ theme }: { theme: ITheme }) => theme?.colorBorderOutlineBtn};
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBgSurface};
  }

  .preview {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    background: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

    img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      transition: transform 0.2s ease;
      animation: ${develop} 0.6s ease-out;
    }
  }

  &:hover .preview img {
    transform: scale(1.1);
  }

  .info {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0 2.8rem 0 0.8rem;
  }

  .extension {
    flex-shrink: 0;
    padding: 0.4rem 0.6rem;
    font-size: 0.9rem;
    font-weight: 700;
    color: #fff;
    background: linear-gradient(135deg, #455a64 0%, #607d8b 100%);
    border-radius: 0.4rem;

    /* an image without a preview, most previews are ready before this shows */
    &.late {
      animation: ${fadeIn} 0.2s ease 0.6s backwards;
    }
  }

  .name {
    min-width: 0;
    font-size: 1.1rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .remove {
    position: absolute;
    top: 0.3rem;
    right: 0.3rem;
    width: 1.6rem;
    height: 1.6rem;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    border: none;
    border-radius: 50%;
    cursor: pointer;
    color: #fff;
    transition: background 0.2s;

    &:hover {
      background: rgba(0, 0, 0, 0.7);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .preview img,
    .extension.late {
      animation: none;
      transition: none;
    }

    &.removing {
      visibility: hidden;
    }

    &:hover .preview img {
      transform: none;
    }
  }
`;

export { Wrapper };
