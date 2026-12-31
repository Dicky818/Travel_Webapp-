import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import type { WeatherData } from '../services/weatherApi';
import type { ActiveTabId, AppState, FxState, LangCode, MobileViewMode, Trip } from '../types/travel';
import type { ExpenseSummary } from '../utils/expenses';

export interface AppContextValue {
  appState: AppState;
  setAppState: Dispatch<SetStateAction<AppState>>;
  activeTrip: Trip | undefined;
  lang: LangCode;
  activeTab: ActiveTabId;
  setActiveTab: Dispatch<SetStateAction<ActiveTabId>>;
  mobileView: MobileViewMode;
  setMobileView: Dispatch<SetStateAction<MobileViewMode>>;
  fxState: FxState;
  effectiveRates: Record<string, number>;
  expenseSummary: ExpenseSummary;
  weather: WeatherData | null;
  notify: (msg: string) => void;
  updateActiveTrip: (updater: (tr: Trip) => Trip) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside <AppContext.Provider>');
  }
  return ctx;
}
