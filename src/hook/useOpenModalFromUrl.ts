import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

const useOpenModalFromUrl = (onOpenModal: () => void, isReady = true) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldOpen = searchParams.get("openModal") === "true" && isReady;

  useEffect(() => {
    if (!shouldOpen) {
      return;
    }
    onOpenModal();
    const updatedParams = new URLSearchParams(searchParams);
    updatedParams.delete("openModal");
    setSearchParams(updatedParams, { replace: true });
  }, [shouldOpen]);
};

export { useOpenModalFromUrl };
