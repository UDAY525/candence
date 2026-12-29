import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      // Edge case #12: reconcile authoritative server state when connectivity returns
      queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
      queryClient.invalidateQueries({ queryKey: ['todayStandup'] });
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [queryClient]);

  return online;
}
