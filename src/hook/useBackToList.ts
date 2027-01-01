import { useNavigate } from "react-router-dom";

const useBackToList = () => {
  const navigate = useNavigate();

  const backToList = (listUrl: string, detailParam: string) => {
    const { navigation } = window as any;
    const previousEntry =
      navigation?.entries()[navigation.currentEntry.index - 1];
    // example: "file:///index.html#/dashboard/connections?tab=proxy"
    const previousUrl = previousEntry?.url.split("#")[1] || "";
    const [previousPath, previousQuery] = previousUrl.split("?");
    const [listPath, listQuery] = listUrl.split("?");
    const previousParams = new URLSearchParams(previousQuery);
    const listTab = new URLSearchParams(listQuery).get("tab");

    const isFromList =
      previousPath === listPath &&
      !previousParams.has(detailParam) &&
      (!listTab || previousParams.get("tab") === listTab);
    if (isFromList) {
      navigate(-1);
      return;
    }
    navigate(listUrl, { replace: true });
  };

  return { backToList };
};

export { useBackToList };
