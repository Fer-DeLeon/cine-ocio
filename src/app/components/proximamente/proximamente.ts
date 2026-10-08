import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { SwPush } from '@angular/service-worker';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-proximamente',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './proximamente.html',
  styleUrl: './proximamente.css'
})
export class ProximamenteComponent implements OnInit {
  esAdmin: boolean = true;
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);
  swPush = inject(SwPush);

  pestanaActiva: 'preventa' | 'alertas' = 'preventa';

  peliculasPreventa: any[] = [];
  peliculasFuturas: any[] = [];

  async ngOnInit() {
    const peliculas = await this.supabase.getPeliculas();
    if (!peliculas) return;

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    peliculas.forEach((p: any) => {
      if (p.fecha_estreno) {
        const fechaEstreno = new Date(p.fecha_estreno + 'T00:00:00');
        const diffTime = fechaEstreno.getTime() - hoy.getTime();
        const diffDays = diffTime / (1000 * 3600 * 24); // Calculamos los días exactos

        if (diffDays > 0 && diffDays <= 7) {
          this.peliculasPreventa.push(p);
        } 
        else if (diffDays > 7) {
          this.peliculasFuturas.push(p);
        }
      }
      this.cdr.detectChanges();
    });
    this.peliculasPreventa.sort((a, b) => new Date(a.fecha_estreno).getTime() - new Date(b.fecha_estreno).getTime());
    this.peliculasFuturas.sort((a, b) => new Date(a.fecha_estreno).getTime() - new Date(b.fecha_estreno).getTime());
  }

  cambiarPestana(pestana: 'preventa' | 'alertas') {
    this.pestanaActiva = pestana;
  }

  async activarNotificacion(titulo: string) {
    try {
      // Verificamos si el navegador soporta notificaciones
      if (!this.swPush.isEnabled) {
        alert('Las notificaciones no están habilitadas en tu navegador.');
        return;
      }

      // Le pedimos permiso al usuario
      const sub = await this.swPush.requestSubscription({
        serverPublicKey: environment.VAPID_PUBLIC_KEY
      });

      // Extraemos las credenciales que nos devolvió el navegador
      const json = sub.toJSON();
      
      // Guardamos todo en tu nueva tabla de Supabase, sumando el título de la peli
      const { error } = await this.supabase.Sup.from('Suscripciones_Notificaciones').insert({
        endpoint: sub.endpoint,
        auth: json.keys?.['auth'],
        p256dh: json.keys?.['p256dh'],
        pelicula_titulo: titulo
      });

      if (error) {
        alert('Hubo un error al activar el aviso.');
        return;
      }

      // Mostramos el mensaje de éxito 
      const alerta = document.querySelector('app-modal-alerta') as any;
      if (alerta && alerta.componentInstance) {
        alerta.componentInstance.mostrar(`¡Aviso activado! Te notificaremos 7 días antes del estreno de ${titulo}.`, 'exito');
      } else {
        alert(`¡Aviso activado! Te notificaremos 7 días antes del estreno de ${titulo}.`);
      }

    } catch (err) {
      console.warn('El usuario denegó el permiso o cerró el cartel:', err);
    }
  }
  async dispararNotificacionAdmin(titulo: string) {
    if (!confirm(`¿Seguro que querés enviar el aviso a todos los suscritos a ${titulo}?`)) {
      return;
    }

    try {
      const response = await fetch(environment.SUPABASE_URL + '/functions/v1/rapid-service', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${environment.SUPABASE_KEY}`,
          'apikey': environment.SUPABASE_KEY, // <-- Esta es la línea clave que faltaba
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ pelicula: titulo }) 
      });

      if (response.ok) {
        alert('¡Notificaciones enviadas con éxito!');
      } else {
        console.error('Error del servidor:', await response.text());
        alert('Hubo un error al enviar las notificaciones.');
      }
    } catch (error) {
      console.error('Error de conexión:', error);
    }
  }
}