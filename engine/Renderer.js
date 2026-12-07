import React, { useEffect } from "react";
import { View, Text, Pressable, TextInput, Switch as RNSwitch, Image as RNImage } from "react-native";
import { useEngine, getIn } from "./Engine";
import { resolve } from "./resolve";

// "16px" -> 16, "1.2rem" -> 19.2, web-only values dropped
function toRNStyle(style) {
  if (!style || typeof style !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(style)) {
    if (typeof v === "string") {
      if (/^-?\d+(\.\d+)?px$/.test(v)) out[k] = parseFloat(v);
      else if (/^-?\d+(\.\d+)?rem$/.test(v)) out[k] = parseFloat(v) * 16;
      else if (/gradient|vh|vw|calc/.test(v)) continue;
      else out[k] = v;
    } else out[k] = v;
  }
  return out;
}
const dir = (d) => (["vertical", "column"].includes(String(d)) ? "column" : "row");

/* ---------- Components (the registry) ---------- */
const Box = ({ style, children }) => <View style={toRNStyle(style)}>{children}</View>;

const Flex = ({ direction, justify, align, gap, wrap, style, children }) => (
  <View style={[{ flexDirection: dir(direction), justifyContent: justify, alignItems: align,
                  gap: parseFloat(gap) || 0, flexWrap: wrap ? "wrap" : "nowrap" }, toRNStyle(style)]}>
    {children}
  </View>
);

const Card = ({ title, style, children }) => (
  <View style={[{ padding: 16, margin: 8, borderRadius: 12, backgroundColor: "#fff",
                  borderWidth: 1, borderColor: "#e5e7eb" }, toRNStyle(style)]}>
    {title ? <Text style={{ fontWeight: "600", marginBottom: 8 }}>{String(title)}</Text> : null}
    {children}
  </View>
);

const sizes = { h1: 28, h2: 22, h3: 18 };
const TextC = ({ content, text, variant, style }) => (
  <Text style={[{ fontSize: sizes[variant] || 16, fontWeight: sizes[variant] ? "700" : "400",
                  color: "#111827", marginVertical: 4 }, toRNStyle(style)]}>
    {String(content ?? text ?? "")}
  </Text>
);

const colors = { primary: "#4F46E5", danger: "#dc2626", outline: "transparent", default: "#1f2937" };
const ButtonC = ({ label, variant, disabled, style, onClick }) => {
  const outline = variant === "outline";
  return (
    <Pressable disabled={!!disabled} onPress={onClick}
      style={[{ padding: 12, borderRadius: 8, margin: 6, alignItems: "center",
                backgroundColor: colors[variant] || colors.default,
                borderWidth: outline ? 1 : 0, borderColor: "#d1d5db", opacity: disabled ? 0.5 : 1 },
              toRNStyle(style)]}>
      <Text style={{ color: outline ? "#374151" : "#fff", fontWeight: "600" }}>{String(label ?? "Button")}</Text>
    </Pressable>
  );
};

const Input = ({ label, placeholder, bind, boundValue, secure, style, setPath }) => (
  <View style={{ margin: 6 }}>
    {label ? <Text style={{ marginBottom: 4 }}>{String(label)}</Text> : null}
    <TextInput value={String(boundValue ?? "")} placeholder={placeholder} secureTextEntry={!!secure}
      onChangeText={(t) => bind && setPath(bind, t)}
      style={[{ borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 10 }, toRNStyle(style)]} />
  </View>
);

const SwitchC = ({ label, bind, boundValue, setPath }) => (
  <View style={{ flexDirection: "row", alignItems: "center", margin: 6, gap: 8 }}>
    <RNSwitch value={!!boundValue} onValueChange={(v) => bind && setPath(bind, v)} />
    {label ? <Text>{String(label)}</Text> : null}
  </View>
);

const ImageC = ({ src, style }) => (
  <RNImage source={{ uri: src }} style={[{ width: "100%", height: 180, borderRadius: 8 }, toRNStyle(style)]} />
);
const Divider = () => <View style={{ height: 1, backgroundColor: "#e5e7eb", marginVertical: 8 }} />;

const registry = {
  box: Box, container: Box, grid: Box, // Grid is a single column on a phone
  flex: Flex, card: Card, text: TextC, button: ButtonC,
  input: Input, textinput: Input, switch: SwitchC, image: ImageC, divider: Divider,
};

/* ---------- Recursive renderer ---------- */
const truthy = (c, state, scope) =>
  typeof c === "string"
    ? c.trim() !== "false" && Boolean(resolve(c, state, scope))
    : Boolean(c);

export function Node({ node, scope = {} }) {
  const { state, execute, setPath } = useEngine();

  useEffect(() => {
    if (node?.onLoad) execute(node.onLoad, scope);
  }, []); // once, when the node appears

  if (!node || typeof node !== "object") return null;

  const cond = node.visibleIf ?? node.visibleWhen;
  if (cond !== undefined && !truthy(cond, state, scope)) return null;

  const type = String(node.type || "").toLowerCase();

  if (type === "list") return <ListNode node={node} scope={scope} />;

  const Comp = registry[type];
  if (!Comp)
    return <Text style={{ color: "red", margin: 4 }}>Unknown component: {String(node.type)}</Text>;

  const { template, ...rest } = node.props || {};
  const props = resolve(rest, state, scope);
  const boundValue = props.bind ? getIn(state, String(props.bind).split(".")) : undefined;
  const onClick = node.onClick ? () => execute(node.onClick, scope) : undefined;

  return (
    <Comp {...props} boundValue={boundValue} setPath={setPath} onClick={onClick}>
      {(node.children || []).map((c, i) => (
        <Node key={c.id || i} node={c} scope={scope} />
      ))}
    </Comp>
  );
}

function ListNode({ node, scope }) {
  const { state } = useEngine();
  const p = node.props || {};
  const data = resolve(p.data, state, scope);
  if (!Array.isArray(data) || !p.template) {
    return (
      <Text style={{ color: "red", margin: 6 }}>
        LIST DEBUG: data={JSON.stringify(data)} | has template: {String(!!p.template)}
      </Text>
    );
  }
  return (
    <View>
      {data.map((item, index) => (
        <Node key={index} node={p.template} scope={{ ...scope, [p.as || "item"]: item, index }} />
      ))}
    </View>
  );
}