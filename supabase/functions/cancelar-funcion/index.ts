// Cancelar función: suspende una función, acredita el importe a los compradores (transacción en PostgreSQL) y los notifica.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import webpush from "npm:web-push@3.6.7"; 

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { pelicula_id, pelicula_titulo, dia, horario, sala } = await req.json();
    
    console.log(`1. Iniciando cancelación para: ${pelicula_titulo} el ${dia} a las ${horario}`);

    const { data: afectados, error: rpcError } = await supabase.rpc('suspender_funcion_y_reembolsar', {
      p_pelicula_id: pelicula_id,
      p_pelicula_titulo: pelicula_titulo,
      p_dia: dia,
      p_horario: horario,
      p_sala: sala
    });

    if (rpcError) throw rpcError;
    
    console.log(`2. RPC ejecutado. Afectados encontrados:`, afectados);

    webpush.setVapidDetails(
      `mailto:${Deno.env.get('VAPID_MAIL') || 'contacto@cineocio.com'}`, 
      Deno.env.get('VAPID_PUBLIC') ?? '',
      Deno.env.get('VAPID_SECRET') ?? ''
    );

    if (afectados && afectados.length > 0) {
      const idsAfectados = afectados.map((a: any) => a.usuario_afectado);
      console.log(`3. IDs de usuarios afectados:`, idsAfectados);
      
      const { data: suscripciones } = await supabase
        .from('suscripciones_push')
        .select('*')
        .in('usuario_id', idsAfectados);
        
      console.log(`4. Suscripciones encontradas en BD:`, suscripciones);

      const payloadPush = JSON.stringify({
        notification: {
          title: 'Función Suspendida',
          body: `Te pedimos disculpas pero por causas de fuerza mayor la función de ${pelicula_titulo} ha sido suspendida. 
          Se te reembolsó el dinero en crédito para una próxima compra. Tocá aquí para reubicarte en otro horario de esta película.`,
          icon: 'assets/icons/icon-72x72.png',
          vibrate: [100, 50, 100],
          data: { 
            onActionClick: {
              default: {
                operation: 'navigateLastFocusedOrOpen',
                url: `/peliculas/${pelicula_id}`
              }
            }
          }  
        }
      });

      if (suscripciones && suscripciones.length > 0) {
        for (const sub of suscripciones) {
          const pushSubscription = {
            endpoint: sub.endpoint,
            keys: { auth: sub.auth, p256dh: sub.p256dh }
          };
          
          try {
            const respuestaPush = await webpush.sendNotification(pushSubscription, payloadPush);
            console.log(`5. ÉXITO PUSH: Mensaje enviado. Status: ${respuestaPush.statusCode}`);
          } catch (e) {
            console.error('5. ERROR PUSH al enviar a endpoint:', e);
          }
        }
      } else {
         console.log(`5. No se encontraron suscripciones push para los usuarios afectados.`);
      }
    } else {
       console.log(`3. No hay usuarios afectados (0 tickets activos).`);
    }

    return new Response(JSON.stringify({ success: true, reembolsos: afectados?.length || 0 }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error: any) {
    console.error("ERROR CRÍTICO:", error.message);
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
  }
});

