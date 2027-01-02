import axios, { AxiosProxyConfig, AxiosRequestConfig, Method } from "axios";
import { logEveryWhere } from "@/electron/service/util";
import { IKeyValue } from "@/electron/type";
import { HTTP_METHOD } from "@/electron/constant";

const MAX_ERROR_BODY_LENGTH = 500;

// rows with an empty key are skipped. Example: ids=1 and ids=2 => { ids: ["1", "2"] }
const toQueryParams = (
  listKeyValue: IKeyValue[],
): { [key: string]: string | string[] } => {
  const result: { [key: string]: string | string[] } = {};
  listKeyValue
    .filter((keyValue) => keyValue?.key?.trim())
    .forEach(({ key, value }) => {
      const oldValue = result[key];
      if (oldValue === undefined) {
        result[key] = String(value);
        return;
      }
      result[key] = [oldValue, String(value)].flat();
    });
  return result;
};

const toHeaders = (listKeyValue: IKeyValue[]): { [key: string]: string } => {
  const result: { [key: string]: string } = {};
  listKeyValue
    .filter((keyValue) => keyValue?.key?.trim())
    .forEach(({ key, value }) => {
      result[key] = String(value);
    });
  return result;
};

const isJson = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

// Example: "status code 400: {"message":"amount is required"}"
const getRequestError = (err: any): Error => {
  const response = err?.response;
  if (!response) {
    return err;
  }
  let body = response.data;
  if (typeof body !== "string") {
    body = JSON.stringify(body);
  }
  const shortBody = String(body || "").slice(0, MAX_ERROR_BODY_LENGTH);
  return Error(
    `Request failed with status code ${response.status}: ${shortBody}`,
  );
};

class HttpRequest {
  callAPI = async (
    method: string,
    url: string,
    requestBody: any,
    headers: IKeyValue[],
    params: IKeyValue[],
    timeout: number,
    proxy?: AxiosProxyConfig,
  ): Promise<[string | null, Error | null]> => {
    try {
      const requestHeaders = toHeaders(headers);
      const config: AxiosRequestConfig = {
        method: method as Method,
        url: url,
        headers: requestHeaders,
        params: toQueryParams(params),
        // a list is sent as ids=1&ids=2, not ids[]=1
        paramsSerializer: { indexes: null },
        timeout,
        proxy,
      };

      const hasBody = method === HTTP_METHOD.POST || method === HTTP_METHOD.PUT;
      if (hasBody && requestBody) {
        config.data = requestBody;
        const hasContentType = Object.keys(requestHeaders).some(
          (key) => key.toLowerCase() === "content-type",
        );
        if (!hasContentType && isJson(requestBody)) {
          requestHeaders["Content-Type"] = "application/json";
        }
      }

      const response = await axios(config);
      const responseData = JSON.stringify(response?.data, null, 4);
      return [responseData, null];
    } catch (err: any) {
      const requestError = getRequestError(err);
      logEveryWhere({ message: `callAPI() error: ${requestError?.message}` });
      return [null, requestError];
    }
  };
}

export { HttpRequest };
