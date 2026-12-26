import { useCallback, useEffect, useState } from 'react';
import { getDb, isDemoMode } from '../db/client';
import * as settingsRepo from '../db/repositories/settingsRepo';
import { useAppStore } from '../state/useAppStore';

export const PRIVACY_SEEN_KEY = 'privacy_note_seen';

// iOS drops a modal presented while another is still animating out.
const SETTLE_MS = 600;

type Phase = 'checking' | 'due' | 'open' | 'closing' | 'done';

export function useFirstLaunchPrivacy(skip: boolean) {
  const lockGateUp = useAppStore((s) => s.lockGateUp);
  const [phase, setPhase] = useState<Phase>(skip ? 'done' : 'checking');

  useEffect(() => {
    if (phase !== 'checking') return;
    (async () => {
      if (await isDemoMode()) return setPhase('done');
      const seen = await settingsRepo.getSetting(await getDb(), PRIVACY_SEEN_KEY);
      setPhase(seen ? 'done' : 'due');
    })().catch(() => setPhase('done'));
  }, [phase]);

  useEffect(() => {
    if (phase !== 'closing' && (phase !== 'due' || lockGateUp)) return;
    const timer = setTimeout(() => setPhase(phase === 'due' ? 'open' : 'done'), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [phase, lockGateUp]);

  const close = useCallback(() => {
    setPhase('closing');
    getDb()
      .then((db) => settingsRepo.setSetting(db, PRIVACY_SEEN_KEY, '1'))
      .catch((e) => console.warn('[privacy] could not save', e));
  }, []);

  return { visible: phase === 'open', holding: phase !== 'done', close };
}
