import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setVibration } from "../ui/haptics";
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
  isPrivacyEnabled: false,
  biometricLock: false,
};
const KEY = "spend-wise-store-v1";

const AppStore = createContext<StoreType | null>(null);

export const AppStoreProvider = ({ children }: { children: React.ReactNode }) => {
  const [budget, setBudget] = useState<BudgetState>(defaultBudget);
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);

  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        setBudget({ ...defaultBudget, ...parsed.budget });
        setPreferences({ ...defaultPreferences, ...parsed.preferences });
      })
      .catch((error) => console.error("Saved settings could not be read:", error))
      .finally(() => setIsLoaded(true));
  }, []);

  // Nothing is written before the saved settings are read, so defaults can't replace them
  useEffect(() => {
    if (isLoaded) AsyncStorage.setItem(KEY, JSON.stringify({ budget, preferences }));
  }, [budget, preferences, isLoaded]);

  useEffect(() => setVibration(preferences.vibration !== false), [preferences.vibration]);

  const value = useMemo<StoreType>(
    () => ({
      budget,
      preferences,
      setBudget,
      setPreferences
    }),
    [budget, preferences]
  );

  // The lock and setup screens depend on these, so nothing is shown until they are known
  if (!isLoaded) return null;

  return <AppStore.Provider value={value}>{children}</AppStore.Provider>;
};

export const useAppStore = () => {
  const store = useContext(AppStore);
  if (!store) throw new Error("useAppStore must be used in provider");
  return store;
};
