import styled from "styled-components";

const Wrapper = styled.span`
  --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);

  position: relative;
  display: block;
  flex: none;
  height: 2rem;
  line-height: 2rem;
  overflow: hidden;
  transition: width 0.5s var(--bounce);

  span {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    white-space: pre;
  }

  i {
    font-style: normal;
    opacity: 0;
    transition:
      transform 0.45s var(--bounce),
      opacity 0.25s;
  }

  .above i {
    transform: translateY(-1.4rem);
  }

  .below i {
    transform: translateY(1.4rem);
  }

  .shown i {
    opacity: 1;
    transform: none;
  }
`;

export { Wrapper };
