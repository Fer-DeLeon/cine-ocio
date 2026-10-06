import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';

@Component({
  selector: 'app-proximamente',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './proximamente.html',
  styleUrl: './proximamente.css'
})
export class ProximamenteComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  // Por defecto arranca en la pestaña de preventa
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

        // Si faltan entre 1 y 7 días: ¡Hay Preventa Activa!
        if (diffDays > 0 && diffDays <= 7) {
          this.peliculasPreventa.push(p);
        } 
        // Si faltan más de 7 días: ¡Aviso de notificación!
        else if (diffDays > 7) {
          this.peliculasFuturas.push(p);
        }
      }
      this.cdr.detectChanges();
    });

    // Ordenamos ambas listas para que los estrenos más próximos salgan primero
    this.peliculasPreventa.sort((a, b) => new Date(a.fecha_estreno).getTime() - new Date(b.fecha_estreno).getTime());
    this.peliculasFuturas.sort((a, b) => new Date(a.fecha_estreno).getTime() - new Date(b.fecha_estreno).getTime());
  }

  cambiarPestana(pestana: 'preventa' | 'alertas') {
    this.pestanaActiva = pestana;
  }

  activarNotificacion(titulo: string) {
    const alerta = document.querySelector('app-modal-alerta') as any;
    if (alerta && alerta.componentInstance) {
      alerta.componentInstance.mostrar(`¡Aviso activado! Te notificaremos 7 días antes del estreno de ${titulo}.`, 'exito');
    } else {
      alert(`¡Aviso activado! Te notificaremos 7 días antes del estreno de ${titulo}.`);
    }
  }
}