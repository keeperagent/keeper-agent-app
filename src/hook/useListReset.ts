import { useEffect } from "react";

type IUseListResetOptions = {
  page: number;
  pageSize: number;
  totalData: number;
  listFilter: unknown[]; // search text, group, status: they change which rows are in the list
  sort?: unknown;
  onSetPage: (page: number) => void;
  onSetSelectedRowKeys: (selectedRowKeys: never[]) => void;
};

/**
 * Keeps the page and the selected rows of a list correct.
 * Example: 3 wallets of group A are selected and the user opens group B. Without this,
 * "Delete" would remove the 3 wallets of group A, which are not on the screen any more.
 */
export const useListReset = (options: IUseListResetOptions) => {
  const { page, pageSize, totalData, onSetPage, onSetSelectedRowKeys } =
    options;
  const filterKey = JSON.stringify(options.listFilter);
  const sortKey = JSON.stringify(options.sort);

  useEffect(() => {
    onSetPage(1);
  }, [filterKey]);

  useEffect(() => {
    onSetSelectedRowKeys([]);
  }, [filterKey, sortKey, page, pageSize]);

  // all rows of the last page were deleted: go to the page before it
  useEffect(() => {
    const lastPage = Math.max(Math.ceil(totalData / pageSize), 1);
    if (page > lastPage) {
      onSetPage(lastPage);
    }
  }, [totalData, pageSize, page]);
};
