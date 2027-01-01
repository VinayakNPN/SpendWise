import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ThemeMode } from "./types";

/** The app's first name. Changing the key would forget the choice people already made. */
const THEME_KEY = "velnora-theme-mode";

type ThemeContextType = { mode: ThemeMode; isDark: boolean; setMode: (mode: ThemeMode) => void };

const ThemeContext = createContext<ThemeContextType | null>(null);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => { if (stored === "light" || stored === "dark" || stored === "system") setModeState(stored); })
      .catch((error) => console.error("The light or dark choice could not be read:", error))
      .finally(() => setIsLoaded(true));
  }, []);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    AsyncStorage.setItem(THEME_KEY, newMode);
  }, []);

  const isDark = mode === "system" ? systemScheme === "dark" : mode === "dark";
  const value = useMemo(() => ({ mode, isDark, setMode }), [mode, isDark, setMode]);

  // Nothing is drawn until the choice is known, so the app never flashes in the wrong one
  if (!isLoaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
};
