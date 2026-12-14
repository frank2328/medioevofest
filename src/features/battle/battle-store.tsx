"use client";

import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { Provider, useDispatch, useSelector } from "react-redux";
import { useState } from "react";

export type Contestant = { name: string; photo: string; score: number };
export type Battle = {
  title: string;
  enabled: boolean;
  participants: { first: Contestant; second: Contestant };
};
export type Slot = keyof Battle["participants"];
export const emptyBattle: Battle = {
  title: "Batalla",
  enabled: false,
  participants: {
    first: { name: "", photo: "", score: 0 },
    second: { name: "", photo: "", score: 0 },
  },
};
const slice = createSlice({
  name: "battle",
  initialState: { battle: emptyBattle, loading: true, error: "", pending: false, cooldownUntil: 0 },
  reducers: {
    received(state, action: PayloadAction<Battle>) { state.battle = action.payload; state.loading = false; state.error = ""; },
    failed(state, action: PayloadAction<string>) { state.error = action.payload; state.loading = false; },
    pending(state, action: PayloadAction<boolean>) { state.pending = action.payload; },
    cooldown(state, action: PayloadAction<number>) { state.cooldownUntil = action.payload; },
  },
});
export const battleActions = slice.actions;
const makeStore = () => configureStore({ reducer: { battle: slice.reducer } });
type Store = ReturnType<typeof makeStore>;
export const useBattleDispatch = useDispatch.withTypes<Store["dispatch"]>();
export const useBattleSelector = useSelector.withTypes<ReturnType<Store["getState"]>>();
export function BattleProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore);
  return <Provider store={store}>{children}</Provider>;
}
