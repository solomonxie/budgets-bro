import { useEffect } from 'react';
import { AppState } from 'react-native';
import { currentMonth } from '../domain/month';
import { useAppStore } from '../state/useAppStore';

export function useFollowCalendarMonth() {
  useEffect(() => {
    let seen = currentMonth();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const now = currentMonth();
      if (now === seen) return;
      seen = now;
      useAppStore.getState().setCurrentMonth(now);
    });
    return () => sub.remove();
  }, []);
}
