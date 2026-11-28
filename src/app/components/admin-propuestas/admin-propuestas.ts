import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-admin-propuestas',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './admin-propuestas.html',
  styleUrl: './admin-propuestas.css'
})
export class AdminPropuestasComponent implements OnInit {
  supabase = inject(SupabaseService);
  alerta = inject(AlertaService);
  router = inject(Router);
  cdr = inject(ChangeDetectorRef);

  propuestasPendientes: any[] = [];

  async ngOnInit() {
    this.propuestasPendientes = await this.supabase.getPropuestasPendientes();
    this.cdr.detectChanges();
  }

  async aceptarPropuesta(propuesta: any) {
    try {
      await this.supabase.actualizarEstadoPropuesta(propuesta.id, 'aceptada');
      // Abrimos "Crear película" con el título y la descripción que mandó el cliente
      this.router.navigate(['/admin/crear-pelicula'], {
        queryParams: { titulo: propuesta.titulo, sinopsis: propuesta.descripcion }
      });
    } catch (error) {
      this.alerta.mostrar('Error al aceptar la propuesta.', 'error');
    }
  }

  async rechazarPropuesta(id: number) {
    const confirmar = await this.alerta.confirmar('¿Estás seguro de rechazar esta propuesta?');
    if (!confirmar) return;

    try {
      await this.supabase.actualizarEstadoPropuesta(id, 'rechazada');
      this.propuestasPendientes = this.propuestasPendientes.filter(p => p.id !== id);
    } catch (error) {
      this.alerta.mostrar('Error al rechazar.', 'error');
    }
  }
}
