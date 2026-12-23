// Aviso de preventa: envía una notificación push a los usuarios suscritos a un próximo estreno.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from 'jsr:@supabase/server@^1';
import * as webpush from 'https://esm.sh/web-push';

export default {

  fetch: withSupabase({ auth: ['publishable', 'secret'] }, async (req, ctx) => {
    try {

      // Atrapamos el título de la película que envió el botón del Admin
      const peticionAngular = await req.json();
      const peliculaElegida = peticionAngular.pelicula;

      if (!peliculaElegida) {
        return new Response(JSON.stringify({ error: "Falta el título de la película" }), { status: 400 });
      }

      const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC');
      const VAPID_SECRET = Deno.env.get('VAPID_SECRET');
      const VAPID_MAIL = Deno.env.get('VAPID_MAIL');

      webpush.setVapidDetails('mailto:' + VAPID_MAIL, VAPID_PUBLIC, VAPID_SECRET);

      // Traemos a los usuarios suscritos a esa película en particular
      const { data, error } = await ctx.supabase
        .from('Suscripciones_Notificaciones')
        .select('*')
        .eq('pelicula_titulo', peliculaElegida);

      if (error || !data || data.length === 0) {
        return new Response(JSON.stringify({ mensaje: "No hay nadie suscrito a esta película" }), { status: 200 });
      }


      // Enviamos el mensaje con el texto dinámico de los 7 días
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


