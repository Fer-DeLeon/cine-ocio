import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';

@Component({
  selector: 'app-panel-supervisor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './panel-supervisor.html',
  styleUrl: './panel-supervisor.css'
})
export class PanelSupervisorComponent implements OnInit {
  supabase = inject(SupabaseService);
  location = inject(Location);

  // Controla qué opción del menú se despliega
  seccionAbierta = signal<string>('');

  // Variables para la Distribución de Butacas
  configSala = signal<any>({
    nombre: '', filas_totales: 0, butacas_izq: 0, 
    butacas_centro: 0, butacas_der: 0, filas_vip: '', filas_accesibles: ''
  });
  guardando = signal<boolean>(false);
  mensajeExito = signal<boolean>(false);

  async ngOnInit() {
    const data = await this.supabase.obtenerConfiguracionSala(1);
    if (data) this.configSala.set(data);
  }

  volver() {
    this.location.back();
  }

  toggleSeccion(seccion: string) {
    // Si toca la misma que está abierta, la cierra. Si toca otra, la abre.
    this.seccionAbierta.set(this.seccionAbierta() === seccion ? '' : seccion);
  }

  async guardarMatriz() {
    this.guardando.set(true);
    this.mensajeExito.set(false);

    const exito = await this.supabase.actualizarConfiguracionSala(1, this.configSala());
    
    this.guardando.set(false);
    if (exito) {
      this.mensajeExito.set(true);
      setTimeout(() => this.mensajeExito.set(false), 3000);
    }
  }
}