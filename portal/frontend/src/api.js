// Everything that talks to the API is in this file.
import { useEffect, useState } from "react";

const KEY_NAME = "creditlens-key";
export const getKey = () => sessionStorage.getItem(KEY_NAME) || "";
export const saveKey = (key) => sessionStorage.setItem(KEY_NAME, key);
export const forgetKey = () => sessionStorage.removeItem(KEY_NAME);

export async function call(path, body, key = getKey()) {
  const response = await fetch(`/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "X-API-Key": key },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error("The API does not answer. Check that it is running, then try again.");
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;

  const detail = data?.detail;
  const message = Array.isArray(detail)
    ? detail.map((d) => `${d.loc?.slice(1).join(" ").replaceAll("_", " ") || "Input"}: ${d.msg.replace("Value error, ", "")}`).join(". ")
    : detail || `The API gave an error (${response.status}). Try again in a moment.`;
  throw Object.assign(new Error(message), { status: response.status });
}

// Load data when a page opens, and again when the path or the body changes.
// "wait" is a short pause, so moving a slider does not send 50 requests.
export function useApi(path, body, wait = 0) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const text = body ? JSON.stringify(body) : null;

  useEffect(() => {
    let newest = true; // an old answer must not replace a new one
    setState((s) => ({ ...s, loading: true }));
    const timer = setTimeout(() => {
      call(path, text ? JSON.parse(text) : undefined)
        .then((data) => newest && setState({ data, error: null, loading: false }))
        .catch((error) => newest && setState((s) => ({ ...s, error, loading: false })));
    }, wait);
    return () => {
      newest = false;
      clearTimeout(timer);
    };
  }, [path, text, wait]);
  return state;
}
