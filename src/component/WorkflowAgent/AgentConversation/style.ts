import styled from "styled-components";
import { ITheme } from "@/style/theme";
import {
  chatMessageStyles,
  chatHistoryMarkerStyles,
  chatScrollOverlayStyles,
} from "@/component/AgentChatView/style";

export const ConversationAreaWrapper = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  ${chatScrollOverlayStyles}
`;

export const AgentConversationWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;

  ${chatMessageStyles}
  ${chatHistoryMarkerStyles}

  .message {
    margin-bottom: 0;
  }

  /* 3.2rem together with the gap, the same as in the agent chat */
  .message.assistant + .message.user {
    margin-top: 2.2rem;
  }

  .date-separator,
  .conversation-start {
    margin: 0;
  }

  .message.user .message-bubble-wrapper {
    max-width: 85%;
  }

  .message .bubble {
    font-size: 1.25rem;
    line-height: 1.55;
  }

  .message.user .bubble {
    padding: 0.8rem 1.2rem;
    border-radius: 1.1rem 1.1rem 0.4rem 1.1rem;
  }

  .message .message-footer {
    margin-top: 0.4rem;
  }

  .message.error .bubble {
    color: var(--color-error);
  }

  .stopped {
    font-size: 1.15rem;
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .message .bubble .markdown-content {
    > :first-child {
      margin-top: 0;
    }

    > :last-child {
      margin-bottom: 0;
    }

    ul {
      padding-left: 2.4rem;
    }

    code {
      font-size: 1.15rem;
    }

    table {
      display: block;
      max-width: 100%;
      overflow-x: auto;
    }
  }
`;
