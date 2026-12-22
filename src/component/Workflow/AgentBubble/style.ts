import styled from "styled-components";

export const AgentBubbleWrapper = styled.div`
  display: flex;

  .agent-bubble {
    display: inline-flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.9rem 1.6rem 0.9rem 1.3rem;
    border-radius: 1.7rem 1.7rem 0.5rem 1.7rem;
    font-size: 1.3rem;
    font-weight: 500;
    line-height: 1;

    &::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: -60%;
      width: 40%;
      background: linear-gradient(
        100deg,
        rgba(255, 255, 255, 0),
        rgba(255, 255, 255, 0.26),
        rgba(255, 255, 255, 0)
      );
      transform: skewX(-20deg);
      animation: agent-bubble-sheen 5s ease-in-out infinite;
      pointer-events: none;
    }

    .spark {
      display: block;
      color: #ffffff;
      filter: drop-shadow(0 0 6px rgba(133, 122, 233, 0.95))
        drop-shadow(0 0 12px rgba(79, 70, 229, 0.7));
    }
  }

  .agent-bubble.on-light {
    &::after {
      background: linear-gradient(
        100deg,
        rgba(255, 255, 255, 0),
        rgba(255, 255, 255, 0.6),
        rgba(255, 255, 255, 0)
      );
    }

    .spark {
      color: rgb(79, 70, 229);
      filter: drop-shadow(0 0 4px rgba(133, 122, 233, 0.5));
    }
  }

  @keyframes agent-bubble-sheen {
    0%,
    65% {
      left: -60%;
    }
    100% {
      left: 130%;
    }
  }
`;
