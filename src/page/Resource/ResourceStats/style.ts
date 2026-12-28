import styled from "styled-components";
import { ITheme } from "@/style/theme";

const ColumnList = styled.div`
  width: 32rem;
  max-height: 36rem;
  overflow-y: auto;
  padding-right: 1.2rem;
  font-size: 1.2rem;
  color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};

  .group {
    padding: 0.7rem 0;
  }

  .group:first-child {
    padding-top: 0.2rem;
  }

  .group:last-child {
    padding-bottom: 0.2rem;
  }

  .group + .group {
    border-top: 1px solid
      ${({ theme }: { theme: ITheme }) => theme.colorBorderSubtle};
  }

  .heading {
    display: flex;
    justify-content: space-between;
    gap: 1.2rem;
    margin-bottom: 0.4rem;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextSecondary};
  }

  .heading .name {
    min-width: 0;
    font-weight: 600;
    color: ${({ theme }: { theme: ITheme }) => theme.colorTextPrimary};
  }

  .name,
  .column {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .columns {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .column {
    max-width: 100%;
    padding: 0.1rem 0.8rem;
    line-height: 1.8rem;
    border-radius: 0.6rem;
    background-color: rgba(133, 122, 233, 0.15);
  }
`;

export { ColumnList };
