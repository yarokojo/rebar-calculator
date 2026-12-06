import { useRebarPro } from '../pro/RebarProContext';

export function usePro() {
  const { isPro, proEmail, loading, busy, unlockWithPaystack, restorePro, reloadOfflinePro } =
    useRebarPro();

  // Keeps compatibility with existing components calling setProStatus(true/false)
  const setProStatus = async (nextState) => {
    if (nextState) {
      await reloadOfflinePro();
    }
  };

  return {
    isPro,
    proEmail,
    loading,
    busy,
    setProStatus,
    unlockWithPaystack,
    restorePro,
    reloadOfflinePro,
  };
}
