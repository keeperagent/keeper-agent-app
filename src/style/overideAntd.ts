import { createGlobalStyle } from "styled-components";
import { ITheme } from "@/style/theme";

const OverideAntdStyle = createGlobalStyle`
  .ant-modal {
    padding-bottom: 5rem !important;
  }

  .ant-table-wrapper {
    width: 100%;
  }

  /* Remove Ant Design scrollbar styling so global.ts ::-webkit-scrollbar rules apply to table */
  .ant-table-wrapper .ant-table {
    --ant-table-sticky-scroll-bar-bg: unset !important;
    scrollbar-color: unset !important;
    border-radius: 1.4rem;
    overflow: clip;
  }

  .ant-table-wrapper .ant-table-tbody > tr:last-child > td {
    border-bottom: none !important;
  }

  .ant-table-tbody-virtual-holder-inner
    > .ant-table-row:last-child
    > .ant-table-cell,
  .ant-table-tbody-virtual-holder-inner
    > div:last-child:not(.ant-table-row)
    > div:last-child
    > .ant-table-cell {
    border-bottom-color: transparent !important;
  }

  /**
   * A virtual table draws its own scrollbar, so ::-webkit-scrollbar rules
   * do not reach it. This gives it the same look as the one in global.ts.
   */
  .ant-table-wrapper .ant-table-tbody-virtual-scrollbar {
    background: ${({ theme }: { theme: ITheme }) => theme?.scrollBarTrackColor};
    border-radius: 1px;
  }

  .ant-table-wrapper .ant-table-tbody-virtual-scrollbar-vertical {
    width: 0.5rem !important;
  }

  .ant-table-wrapper .ant-table-tbody-virtual-scrollbar-horizontal {
    height: 0.5rem !important;
  }

  .ant-table-wrapper .ant-table-tbody-virtual-scrollbar-thumb {
    background: ${({ theme }: { theme: ITheme }) => theme?.scrollBarThumbColor} !important;
    border-radius: 1px !important;
  }

 
  .ant-table-wrapper
    .ant-table:not(:hover)
    .ant-table-tbody-virtual-scrollbar:not(
      :has(.ant-table-tbody-virtual-scrollbar-thumb-moving)
    ) {
    opacity: 0;
  }

  .ant-table-wrapper .ant-table:not(:hover) ::-webkit-scrollbar-thumb,
  .ant-table-wrapper .ant-table:not(:hover) ::-webkit-scrollbar-track {
    background: transparent !important;
  }

  .ant-pagination .ant-pagination-item,
  .ant-pagination .ant-pagination-prev,
  .ant-pagination .ant-pagination-next,
  .ant-pagination .ant-pagination-jump-prev,
  .ant-pagination .ant-pagination-jump-next {
    min-width: 2.6rem;
    height: 2.6rem;
    line-height: 2.6rem;
    margin-inline-end: 0.4rem;
    border: none;
    border-radius: 0.8rem;
    font-size: 1.2rem;
  }

  .ant-pagination .ant-pagination-item a {
    color: ${({ theme }: { theme: ITheme }) => theme?.colorTextSecondary};
  }

  .ant-pagination .ant-pagination-item-active {
    background-color: ${({ theme }: { theme: ITheme }) => theme?.colorBorderSubtle};

    a,
    &:hover a {
      color: ${({ theme }: { theme: ITheme }) => theme?.colorTextPrimary};
    }
  }

  .ant-pagination .ant-pagination-options .ant-select {
    height: 2.6rem;
    border-radius: 0.8rem;
    font-size: 1.2rem;
  }

  .ant-pagination .ant-pagination-options .ant-select,
  .ant-pagination .ant-pagination-options .ant-select:hover,
  .ant-pagination .ant-pagination-options .ant-select-focused {
    border-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorBorderSubtle} !important;
    box-shadow: none !important;
    outline: none !important;
  }

  .pagination-size-popup .ant-select-item {
    min-height: 2.6rem;
    font-size: 1.2rem;
  }

  .ant-table-wrapper .ant-table-thead > tr > th,
  .ant-table-wrapper .ant-table-thead > tr > td {
    font-size: 1.2rem;
    font-weight: 400 !important;
    color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextSecondary} !important;

    &::before {
      display: none;
    }
  }

  .ant-color-picker-trigger .ant-color-picker-color-block-inner {
    box-shadow: inset 0 0 0 1px
      ${({ theme }: { theme: ITheme }) => theme?.colorSwatchBorder} !important;
  }

  .ant-color-picker {
    .ant-popover-container,
    .ant-popover-inner {
      padding: 1rem !important;
    }

    .ant-color-picker-inner-content,
    .ant-color-picker-panel {
      width: 19rem;
    }

    .ant-color-picker-select,
    .ant-color-picker-select .ant-color-picker-palette,
    .ant-color-picker-select .ant-color-picker-saturation {
      height: 10rem !important;
      min-height: unset;
    }

    .ant-color-picker-slider-container {
      gap: 0.8rem;
      margin-bottom: 0.8rem;
    }

    .ant-color-picker-slider-container .ant-color-picker-color-block {
      width: 1.6rem;
      height: 1.6rem;
    }

    .ant-color-picker-input-container {
      font-size: 1.1rem;

      .ant-select,
      .ant-input {
        font-size: 1.1rem;
      }
    }

    .ant-divider {
      margin: 0.8rem 0;
    }

    .ant-color-picker-presets .ant-collapse-header {
      display: none !important;
    }

    .ant-collapse-body {
      padding: 0 !important;
    }

    .ant-color-picker-presets .ant-color-picker-presets-items {
      display: grid !important;
      grid-template-columns: repeat(7, 1fr);
      justify-items: center;
      gap: 0.8rem 0;
    }

    .ant-color-picker-presets-color,
    .ant-color-picker-presets-color .ant-color-picker-color-block-inner {
      width: 1.6rem !important;
      height: 1.6rem !important;
    }

    .ant-color-picker-presets-color-checked::after {
      width: 0.4rem !important;
      height: 0.7rem !important;
      inset-inline-start: 50% !important;
      top: 45% !important;
      border-width: 0 1.5px 1.5px 0 !important;
      transform: translate(-50%, -50%) rotate(45deg) !important;
    }

    .ant-color-picker-presets-color::before {
      width: 2rem !important;
      height: 2rem !important;
    }
  }

  .ant-input {
    border-color: transparent !important;
  }

  .ant-form-item-label label {
    font-size: 1.3rem !important;
  }

  .ant-form-item {
    margin-bottom: 1.5rem !important;
  }

  .ant-input-group-addon {
    border-radius: 4px !important;
    border: none !important;
    background-color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorBgSecondary} !important;
  }

  .ant-btn {
    font-size: 1.3rem;
    box-shadow: none;
  }

  .ant-segmented-item-label {
    font-size: 1.3rem !important;
    display: flex;
    align-items: center;
  }

  .ant-tabs-tab:not(.ant-tabs-tab-active):not(:hover)
    .ant-tabs-tab-btn:focus:not(:focus-visible) {
    color: inherit;
  }

  .ant-tabs-tab-active .ant-tabs-tab-btn {
    color:  ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextPrimary} !important;
    font-weight: 500 !important;
  }

  .ant-table-cell {
    font-size: 1.3rem;
  }

  /* Cells of a virtual table are divs, so they do not center their content like a real table */
  .ant-table-tbody-virtual .ant-table-cell {
    align-content: center;
  }

  /* As inline text the color square sits too high, as a block it is exactly in the middle */
  .ant-table-tbody-virtual .ant-table-cell .ant-color-picker-trigger {
    display: flex;
    width: fit-content !important;
    margin: 0 auto;
  }

  .ant-table-expand-icon-col {
    width: 3rem !important;
  }

  .ant-form-item-explain-error {
    font-size: 1.2rem;
    margin-top: 0.7rem !important;
    margin-bottom: 0.5rem !important;
  }

  .ant-alert {
    font-size: 1.2rem !important;
  }

  .ant-steps-item-title {
    font-size: 1.2rem !important;
  }
  
  .ant-badge-count {
    padding: 0.2rem 0.8rem !important;
    height: auto !important;
    font-size: 1rem !important;
    font-weight: 600 !important;
  }

  .ant-popconfirm-message-title {
    font-size: 1.3rem;
  }

  .ant-popconfirm-buttons > * {
    font-size: 1.1rem !important;
  }

  .ant-tooltip-inner {
    font-size: 1.1rem;
  }

  .ant-btn-sm {
    font-size: 1.2rem !important;
  }

  .ant-alert-message {
    font-size: 1.1rem;
    font-weight: 500;
  }

  .ant-tabs-nav-operations {
    display: none !important;
  }

  .ant-radio-wrapper {
    font-size: 1.3rem !important;
    margin-top: 0.4rem;
  }

  .ant-checkbox-wrapper {
    font-size: 1.3rem !important;
  }

  .ant-dropdown-menu-item-selected {
    color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextPrimary} !important;
  }

  /* Custom Primary Button: outline → fill sweep + shadow */
  .ant-btn-primary {
    position: relative;
    overflow: hidden;
    background: transparent !important;
    color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextPrimary} !important;
    border: 1px solid var(--color-primary) !important;
    transition: color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
                box-shadow 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 4px 4px 0px 0px rgba(79, 70, 229, 0.4) !important;

    &::before {
      content: "";
      position: absolute;
      inset: 0;
      background: var(--color-primary);
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      z-index: 0;
    }

    & > * {
      position: relative;
      z-index: 1;
    }

    &:hover,
    &:focus-visible {
      box-shadow: 0px 0px 0px 0px rgba(79, 70, 229, 0.4) !important;
      color: #fff !important;

      &::before {
        transform: scaleX(1);
      }
    }

    &:active {
      box-shadow: 2px 2px 0px 0px rgba(79, 70, 229, 0.4) !important;
      color: #fff !important;
    }

    &[disabled] {
      opacity: 0.5;
      box-shadow: none !important;

      &::before {
        display: none;
      }
    }
  }

  /* Default Button: outline → neutral fill sweep, no shadow */
  .ant-btn-default {
    position: relative;
    overflow: hidden;
    background: transparent !important;
    color: ${({ theme }: { theme: ITheme }) =>
      theme?.colorTextSecondary} !important;
    border: 1px solid ${({ theme }: { theme: ITheme }) =>
      theme?.colorBorder} !important;
    transition: color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
                border-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
                box-shadow 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 3px 3px 0px 0px rgba(110, 107, 123, 0.25) !important;

    &::before {
      content: "";
      position: absolute;
      inset: 0;
      background: ${({ theme }: { theme: ITheme }) =>
        theme?.colorTextSecondary};
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      z-index: 0;
    }

    > * {
      position: relative;
      z-index: 1;
    }

    &:hover {
      color: #fff !important;
      border-color: ${({ theme }: { theme: ITheme }) =>
        theme?.colorTextSecondary} !important;
      box-shadow: 0px 0px 0px 0px rgba(110, 107, 123, 0.25) !important;

      &::before {
        transform: scaleX(1);
      }
    }

    &:active {
      color: #fff !important;
      box-shadow: 2px 2px 0px 0px rgba(110, 107, 123, 0.25) !important;
    }

    &[disabled] {
      opacity: 0.5;
      box-shadow: none !important;

      &::before {
        display: none;
      }
    }
  }

  /* Danger Button: red outline → red fill sweep */
  .ant-btn-dangerous {
    color: #ff4d4f !important;
    border-color: #ff4d4f !important;
    box-shadow: 3px 3px 0px 0px rgba(255, 77, 79, 0.25) !important;

    &::before {
      background: #ff4d4f;
    }

    &:hover {
      color: #fff !important;
      border-color: #ff4d4f !important;
      box-shadow: 0px 0px 0px 0px rgba(255, 77, 79, 0.25) !important;
    }

    &:active {
      color: #ff4d4f !important;
      box-shadow: 2px 2px 0px 0px rgba(255, 77, 79, 0.25) !important;
    }
  }

  .ant-color-picker-trigger {
    min-width: 0 !important;
    min-height: 0 !important;
    width: auto !important;
    height: auto !important;
    padding: 0 !important;
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;

    .ant-color-picker-color-block {
      width: 1.5rem !important;
      height: 1.5rem !important;
      border-radius: 3px !important;
      box-shadow: none !important;
    }

    .ant-color-picker-color-block-inner {
      border-radius: 3px !important;
    }
  }
`;

export { OverideAntdStyle };
