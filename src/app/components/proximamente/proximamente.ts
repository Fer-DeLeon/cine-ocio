import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { SwPush } from '@angular/service-worker';
import { environment } from '../../../environments/environment';
import { AlertaService } from '../../../services/alerta.service';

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
  alertaService = inject(AlertaService);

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
        this.alertaService.mostrar('Las notificaciones no están habilitadas en tu navegador.', 'error');
        return;
      }

      // Le pedimos permiso al usuario
      const sub = await this.swPush.requestSubscription({
        serverPublicKey: environment.VAPID_PUBLIC_KEY
      });

      // Extraemos las credenciales que nos devolvió el navegador
      const json = sub.toJSON();
      
      // Guardamos todo en tu nueva tabla de Supabase
      const { error } = await this.supabase.Sup.from('Suscripciones_Notificaciones').insert({
        endpoint: sub.endpoint,
        auth: json.keys?.['auth'],
        p256dh: json.keys?.['p256dh'],
        pelicula_titulo: titulo
      });

      if (error) {
        this.alertaService.mostrar('Hubo un error al activar el aviso.', 'error');
        return;
      }

      this.alertaService.mostrar(`¡Aviso activado! Te notificaremos 7 días antes del estreno de ${titulo}.`, 'exito');

    } catch (err) {
      console.warn('El usuario denegó el permiso o cerró el cartel:', err);
    }
  }

  async dispararNotificacionAdmin(titulo: string) {
    const confirmado = await this.alertaService.confirmar(`¿Seguro que querés enviar el aviso a todos sobre ${titulo}?`);
    
    if (!confirmado) {
      return;
    }

    try {
      const response = await fetch(environment.SUPABASE_URL + '/functions/v1/rapid-service', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${environment.SUPABASE_KEY}`,
          'apikey': environment.SUPABASE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ pelicula: titulo }) 
      });

      // LEEMOS LO QUE RESPONDE LA FUNCIÓN
      const data = await response.json(); 

      if (response.ok) {
        if (data.exitoso) {
          // Si todo salió bien
          this.alertaService.mostrar(`¡Éxito! Se enviaron ${data.cantidad} notificaciones de ${titulo}.`, 'exito');
        } else if (data.mensaje) {
          // Si no había suscriptores
          this.alertaService.mostrar(data.mensaje, 'info'); 
        }
      } else {
        // Si tiró un error 400 o 500
        this.alertaService.mostrar(data.error || 'Hubo un error al procesar las notificaciones.', 'error');
      }
    } catch (error) {
      console.error('Error de conexión:', error);
      this.alertaService.mostrar('Error de conexión con el servidor.', 'error');
    }
  }

  get miRol() {
    return this.supabase.rolDelUsuario;
  }
}