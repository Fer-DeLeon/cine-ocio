/*
AVISO DE PREVENTA
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from 'jsr:@supabase/server@^1';
import * as webpush from 'https://esm.sh/web-push';

export default {

  fetch: withSupabase({ auth: ['publishable', 'secret'] }, async (req, ctx) => {
    try {

      // 1. Atrapamos el título de la película que envió el botón del Admin
      const peticionAngular = await req.json();
      const peliculaElegida = peticionAngular.pelicula;

      if (!peliculaElegida) {
        return new Response(JSON.stringify({ error: "Falta el título de la película" }), { status: 400 });
      }

      const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC');
      const VAPID_SECRET = Deno.env.get('VAPID_SECRET');
      const VAPID_MAIL = Deno.env.get('VAPID_MAIL');

      webpush.setVapidDetails('mailto:' + VAPID_MAIL, VAPID_PUBLIC, VAPID_SECRET);

      // 2. Traemos SOLO a los usuarios suscritos a esa película en particular (.eq)
      const { data, error } = await ctx.supabase
        .from('Suscripciones_Notificaciones')
        .select('*')
        .eq('pelicula_titulo', peliculaElegida);

      if (error || !data || data.length === 0) {
        return new Response(JSON.stringify({ mensaje: "No hay nadie suscrito a esta película" }), { status: 200 });
      }


      // 3. Enviamos el mensaje con el texto dinámico de los 7 días
      let enviadas = 0;
      for (const sus of data) {
        const { endpoint, auth, p256dh, pelicula_titulo } = sus;
        try {
          await webpush.sendNotification(
            { endpoint, keys: { p256dh, auth } },
            JSON.stringify({
              notification: {
                title: '¡Preventa Habilitada!',
                body: `Faltan 7 días para el estreno de ${pelicula_titulo}. ¡Comprá tu entrada ahora!`,
                vibrate: [100, 50, 100],
                data: { url: 'https://proyecto-cine-jet.vercel.app/proximamente' },
              },
            })
          );
          enviadas++;
        } catch (pushErr) {
          console.error("Fallo el envío", pushErr);
        }
      }
      return new Response(JSON.stringify({ exitoso: true, cantidad: enviadas }), { status: 200 });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), { status: 500 });
    }
  }),

};


CANCELAR FUNCION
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

SALA ESPERA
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

    webpush.setVapidDetails(
      `mailto:${Deno.env.get('VAPID_MAIL') || 'contacto@cineocio.com'}`, 
      Deno.env.get('VAPID_PUBLIC') ?? '',
      Deno.env.get('VAPID_SECRET') ?? ''
    );

    // 1. Notificación INMEDIATA (Llamada desde Angular al cancelar)
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      if (body.usuario_id) {
         await enviarPush(supabase, body.usuario_id, body.pelicula);
         return new Response(JSON.stringify({ success: true, tipo: 'inmediato' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }

    // 2. El CRON (El barrido de vencimientos de 15 minutos)
    const limiteTiempo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    
    const { data: vencidos } = await supabase
      .from('lista_espera')
      .select('*')
      .eq('estado', 'notificado')
      .lt('hora_notificacion', limiteTiempo);

    if (vencidos && vencidos.length > 0) {
      for (const item of vencidos) {
        await supabase.from('lista_espera').update({ estado: 'vencido' }).eq('id', item.id);
        
        const { data: siguientes } = await supabase
          .from('lista_espera')
          .select('*')
          .eq('pelicula', item.pelicula).eq('dia', item.dia)
          .eq('horario', item.horario).eq('sala', item.sala)
          .eq('estado', 'en_espera')
          .order('fecha_registro', { ascending: true })
          .limit(1);

        if (siguientes && siguientes.length > 0) {
          const siguiente = siguientes[0];
          await supabase.from('lista_espera').update({ 
            estado: 'notificado', 
            hora_notificacion: new Date().toISOString() 
          }).eq('id', siguiente.id);
          
          await enviarPush(supabase, siguiente.usuario_id, siguiente.pelicula);
        }
      }
    }

    return new Response(JSON.stringify({ success: true, procesados: vencidos?.length || 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: corsHeaders });
  }
});

async function enviarPush(supabase: any, usuario_id: string, pelicula: string) {
  console.log(`Buscando suscripciones para el usuario: ${usuario_id}`);
  const { data: suscripciones, error } = await supabase.from('suscripciones_push').select('*').eq('usuario_id', usuario_id);

  if (error) {
    console.error('Error en base de datos:', error);
    return;
  }

  // Buscamos el ID de la película
  const { data: peliDb } = await supabase.from('peliculas').select('id').eq('titulo', pelicula).single();
  const urlDestino = peliDb ? `/peliculas/${peliDb.id}` : '/home';

  // Buscamos el nombre del usuario
  const { data: usuarioDb } = await supabase.from('Usuarios').select('nombre').eq('id', usuario_id).single();
  // Formateamos el nombre para que quede "Nombre, " (o vacío si no tiene)
  const saludoNombre = usuarioDb?.nombre ? `${usuarioDb.nombre}, ` : '';

  if (suscripciones && suscripciones.length > 0) {
    console.log(`Se encontraron ${suscripciones.length} dispositivos. Armando Push...`);
    
    const payloadPush = JSON.stringify({
      notification: {
        title: '¡Butaca Liberada!',
        body:`Hola ${saludoNombre} se liberó un lugar para ${pelicula}. Tenés 15 minutos para realizar la compra, en caso que no lo realices, el turno pasará al siguiente cliente.`,
        icon: 'assets/icons/icon-72x72.png',
        vibrate: [200, 100, 200],
        data: {
          onActionClick: {
            default: {
              operation: 'navigateLastFocusedOrOpen',
              url: urlDestino
            }
          }
        }
      }
    });

    for (const sub of suscripciones) {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { auth: sub.auth, p256dh: sub.p256dh } }, payloadPush);
        console.log('Push enviado con éxito a:', sub.endpoint);
      } catch (e) {
        console.error('Fallo web-push:', e);
      }
    }
  } else {
    console.log('AVISO: El usuario no tiene suscripciones Push en la base de datos.');
  }
}

};*/