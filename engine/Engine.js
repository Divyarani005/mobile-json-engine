import React, { createContext, useContext, useRef, useState, useCallback } from "react";
import { Alert, Platform, ToastAndroid } from "react-native";
import { resolve } from "./resolve";

const EngineContext = createContext(null);
export const useEngine = () => useContext(EngineContext);

export const getIn = (obj, parts) =>
  parts.reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);

const setIn = (obj, parts, value) => {
  if (parts.length === 0) return value;
  const [head, ...tail] = parts;
  const child = obj == null ? undefined : obj[head];
  if (Array.isArray(obj)) {
    const copy = [...obj];
    copy[Number(head)] = setIn(child, tail, value);
    return copy;
  }
  return { ...(obj || {}), [head]: setIn(child, tail, value) };
};

export function EngineProvider({ app, children }) {
  const initial = { data: app.data || {}, nav: [app.app.initialPage] };
  const [state, setState] = useState(initial);
  const ref = useRef(initial); // always-fresh copy, so chained actions see each other's results

  const commit = (next) => {
    ref.current = next;
    setState(next);
  };

  // Direct write used by inputs (the typed text is NOT evaluated as an expression)
  const setPath = useCallback((path, value) => {
    const parts = String(path).split(".");
    if (parts[0] !== "data") return;
    commit(setIn(ref.current, parts, value));
  }, []);

  const execute = useCallback(async (actions = [], scope = {}) => {
    for (const a of actions) {
      try {
        const p = resolve(a.payload || {}, ref.current, scope); // resolved at run time
        switch (a.type) {
          case "SET_STATE":
            commit({ ...ref.current, data: { ...ref.current.data, ...p } });
            break;
          case "SET_PATH":
            setPath(p.path, p.value);
            break;
          case "APPEND_TO_LIST": {
            const parts = p.path.split(".");
            const cur = getIn(ref.current, parts);
            commit(setIn(ref.current, parts, [...(Array.isArray(cur) ? cur : []), p.value]));
            break;
          }
          case "REMOVE_FROM_LIST": { // your own extension; document it in the README
            const parts = p.path.split(".");
            const cur = getIn(ref.current, parts);
            if (Array.isArray(cur))
              commit(setIn(ref.current, parts, cur.filter((_, i) => i !== Number(p.index))));
            break;
          }
          case "NAVIGATE":
            commit({ ...ref.current, nav: [...ref.current.nav, p.pageId || p.target] });
            break;
          case "GO_BACK":
            if (ref.current.nav.length > 1)
              commit({ ...ref.current, nav: ref.current.nav.slice(0, -1) });
            break;
          case "TOAST":
            if (Platform.OS === "android") ToastAndroid.show(String(p.message), ToastAndroid.SHORT);
            else Alert.alert(String(p.message));
            break;
          case "DELAY":
            await new Promise((r) => setTimeout(r, p.ms || 1000));
            break;
          case "API_CALL": {
            const res = await fetch(p.url, {
              method: p.method || "GET",
              headers: { "Content-Type": "application/json" },
              body: p.body ? JSON.stringify(p.body) : undefined,
            });
            if (!res.ok) throw new Error(res.statusText);
            const json = await res.json();
            if (p.targetKey)
              commit({ ...ref.current, data: { ...ref.current.data, [p.targetKey]: json } });
            break;
          }
          default:
            console.warn("Unknown action:", a.type);
        }
        if (a.onSuccess) await execute(a.onSuccess, scope);
      } catch (err) {
        console.warn("Action failed", a.type, err);
        if (a.onError) await execute(a.onError, scope);
      }
    }
  }, [setPath]);

  return (
    <EngineContext.Provider value={{ state, execute, setPath }}>
      {children}
    </EngineContext.Provider>
  );
}