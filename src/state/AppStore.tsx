import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BudgetState, UserPreferences } from "./types";

type StoreType = {
  budget: BudgetState;
  preferences: UserPreferences;
  setBudget: (budget: BudgetState) => void;
  setPreferences: (prefs: UserPreferences) => void;
};

const defaultBudget: BudgetState = {
  monthlyLimit: 30000,
  categoryLimits: {
    Food: 6000,
    Rent: 0,
    Transport: 0,
    Health: 0,
    Entertainment: 0,
    Shopping: 0,
    Other: 0
  }
};
const defaultPreferences: UserPreferences = {
  dailyReminder: true,
  currency: "INR",
  compactMode: false,
  themeMode: "system",
  isPrivacyEnabled: false,
  biometricLock: false,
};
const KEY = "spend-wise-store-v1";

const AppStore = createContext<StoreType | null>(null);

export const AppStoreProvider = ({ children }: { children: React.ReactNode }) => {
  const [budget, setBudget] = useState<BudgetState>(defaultBudget);
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw: any) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setBudget(parsed.budget ?? defaultBudget);
      setPreferences(parsed.preferences ?? defaultPreferences);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ budget, preferences }));
  }, [budget, preferences]);

  const value = useMemo<StoreType>(
    () => ({
      budget,
      preferences,
      setBudget,
      setPreferences
    }),
    [budget, preferences]
  );

  return <AppStore.Provider value={value}>{children}</AppStore.Provider>;
};

export const useAppStore = () => {
  const store = useContext(AppStore);
  if (!store) throw new Error("useAppStore must be used in provider");
  return store;
};
