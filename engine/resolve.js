const SIMPLE = /^[A-Za-z_$][\w$]*(\.[\w$]+)*$/;

function lookup(expr, state, scope) {
  const root = { state, data: state.data, ...scope };
  return expr
    .split(".")
    .reduce((acc, k) => (acc == null ? undefined : acc[k]), root);
}

// Evaluates one {{ expression }}
export function evaluate(expr, state, scope = {}) {
  const e = String(expr).trim();
  if (SIMPLE.test(e)) return lookup(e, state, scope); // plain names: no eval needed
  try {
    const keys = Object.keys(scope);
    const fn = new Function("state", "data", ...keys, `return (${e});`);
    const r = fn(state, state.data, ...keys.map((k) => scope[k]));
    if (r !== undefined && r !== null && typeof r !== "function") return r;
  } catch (err) {
    /* bad expression: fall through */
  }
  return undefined;
}

export function resolve(value, state, scope = {}) {
  if (typeof value === "string") {
    const t = value.trim();
    const isWhole =
      t.startsWith("{{") && t.endsWith("}}") && t.indexOf("}}") === t.length - 2;
    if (isWhole) return evaluate(t.slice(2, -2), state, scope);
    return value.replace(/\{\{([\s\S]+?)\}\}/g, (_, e) => {
      const v = evaluate(e, state, scope);
      return v === undefined ? "" : String(v);
    });
  }
  if (Array.isArray(value)) return value.map((v) => resolve(v, state, scope));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolve(v, state, scope)])
    );
  return value;
}