import React, { useEffect } from "react";
import { SafeAreaView, ScrollView, View, Text, Pressable, BackHandler, StatusBar } from "react-native";
import { EngineProvider, useEngine } from "./engine/Engine";
import { Node } from "./engine/Renderer";
import app from "./apps/todo.json"; // <- the only line that picks the app

function Screen() {
  const { state, execute } = useEngine();
  const pageId = state.nav[state.nav.length - 1];
  const page = app.pages.find((p) => p.id === pageId);
  const canGoBack = state.nav.length > 1;

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack) { execute([{ type: "GO_BACK" }]); return true; }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  return (
   <View style={{ flex: 1, backgroundColor: "#f3f4f6", paddingTop: StatusBar.currentHeight || 30 }}>
      <View style={{ flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: "#fff" }}>
        {canGoBack && (
          <Pressable onPress={() => execute([{ type: "GO_BACK" }])}>
            <Text style={{ fontSize: 18, marginRight: 12 }}>←</Text>
          </Pressable>
        )}
        <Text style={{ fontSize: 18, fontWeight: "700" }}>{page?.title || app.app.name}</Text>
      </View>
      
      {page ? (

        <ScrollView key={pageId} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12 }}>
          {(page.children || []).map((c, i) => <Node key={c.id || i} node={c} />)}
        </ScrollView>
      ) : (
        <Text style={{ color: "red", padding: 16 }}>Page not found: {pageId}</Text>
      )}
  </View>
  );
}

export default function App() {
  return (
    <EngineProvider app={app}>
      <Screen />
    </EngineProvider>
  );
}