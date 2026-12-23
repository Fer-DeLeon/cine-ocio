// Lista de espera: avisa al primero de la fila cuando se libera una butaca y controla el plazo de 15 minutos.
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
