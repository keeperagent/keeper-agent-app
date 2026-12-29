import styled from "styled-components";

const HelpWrapper = styled.div`
  display: flex;
  align-items: center;

  & > span {
    margin-right: 0.5rem;
  }
`;

const IconWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;

  &:hover {
    svg {
      stroke: var(--color-primary);
    }
  }

  svg {
    height: 1.3rem;
    width: 1.3rem;
    min-width: 1.3rem;
    min-height: 1.3rem;
  }
`;

export { HelpWrapper, IconWrapper };
