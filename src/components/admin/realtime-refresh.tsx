'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { subscribeStaffPush } from '@/actions/push';
import { registerPush } from '@/lib/push-client';
import { useAlerts } from '@/lib/use-alerts';
import { createClient } from '@/lib/supabase/client';

/** Escucha los pedidos en tiempo real (Supabase Realtime), refresca la pantalla y, si se activa, suena un aviso. */
export function RealtimeRefresh() {
  const router = useRouter();
  const { beep, badge } = useAlerts(() => void registerPush().then((s) => s && subscribeStaffPush(s)));

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('orders-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        router.refresh();
        if (payload.eventType === 'INSERT') beep();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, beep]);

  return badge;
}
