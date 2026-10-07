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

  seccionAbierta = signal<string>('');
  salaSeleccionada = signal<string>('Sala 1');
  peliculasCartelera = signal<any[]>([]);
  guardandoFechas = signal<boolean>(false);
  mensajeFechas = signal<boolean>(false);
  mostrarModalBorrar = signal<boolean>(false);
  itemABorrar = signal<any>(null);
  eliminando = signal<boolean>(false);

  configSala = signal<any>({
    filas_vip: '', 
    filas_accesibles: ''
  });

  guardando = signal<boolean>(false);
  mensajeExito = signal<boolean>(false);

  async ngOnInit() {
    const data = await this.supabase.obtenerConfiguracionSala(1);
    if (data) this.configSala.set(data);

    const peliculas = await this.supabase.obtenerTodasLasPeliculas();
    if (peliculas) this.peliculasCartelera.set(peliculas);
  }

  volver() {
    this.location.back();
  }

  toggleSeccion(seccion: string) {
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

  get funcionesDeLaSala() {
    let lista: any[] = [];
    const salaFiltro = this.salaSeleccionada();

    for (let peli of this.peliculasCartelera()) {
      if (!peli.funciones) continue;

      for (let func of peli.funciones) {
        for (let i = 0; i < func.horarios.length; i++) {
          let hor = func.horarios[i];
          if (typeof hor === 'string') {
            hor = { hora: hor, sala: 'Sala 1' };
            func.horarios[i] = hor; 
          }
          if (hor.sala === salaFiltro) {
            lista.push({
              peliculaId: peli.id,
              peliculaData: peli,
              titulo: peli.titulo,
              idioma: func.idioma,
              formato: func.formato,
              horarioRef: hor
            });
          }
        }
      }
    }
    return lista.sort((a, b) => a.horarioRef.hora.localeCompare(b.horarioRef.hora));
  }

  async guardarFechas() {
    this.guardandoFechas.set(true);

    const peliculasAActualizar = [...new Set(this.funcionesDeLaSala.map(f => f.peliculaData))];

    for (let peli of peliculasAActualizar) {
      await this.supabase.actualizarFuncionesPelicula(peli.id, peli.funciones);
    }

    this.guardandoFechas.set(false);
    this.mensajeFechas.set(true);
    setTimeout(() => this.mensajeFechas.set(false), 3000);
  }

  abrirModalBorrar(item: any) {
    this.itemABorrar.set(item);
    this.mostrarModalBorrar.set(true);
  }

  cerrarModalBorrar() {
    this.mostrarModalBorrar.set(false);
    this.itemABorrar.set(null);
  }

  async confirmarBorrado() {
    const item = this.itemABorrar();
    if (!item) return;

    this.eliminando.set(true);

    const peliIndex = this.peliculasCartelera().findIndex(p => p.id === item.peliculaId);     //Buscamos la película
    if (peliIndex === -1) return;

    const peli = this.peliculasCartelera()[peliIndex];
    const funcionesCopia = JSON.parse(JSON.stringify(peli.funciones));

    const funcIndex = funcionesCopia.findIndex((f: any) => f.idioma === item.idioma && f.formato === item.formato);     //Buscamos el bloque de idioma/formato exacto
    if (funcIndex !== -1) {
      
      funcionesCopia[funcIndex].horarios = funcionesCopia[funcIndex].horarios.filter(       //Elimina el horario exacto que coincide con la hora y sala
        (h: any) => !(h.hora === item.horarioRef.hora && h.sala === item.horarioRef.sala)
      );

      if (funcionesCopia[funcIndex].horarios.length === 0) {       // Si la película se quedó sin horarios en ese idioma/formato, borramos el bloque entero
        funcionesCopia.splice(funcIndex, 1);
      }

      const exito = await this.supabase.actualizarFuncionesPelicula(peli.id, funcionesCopia);

      if (exito) {
        const peliculasActualizadas = [...this.peliculasCartelera()];
        peliculasActualizadas[peliIndex].funciones = funcionesCopia;
        this.peliculasCartelera.set(peliculasActualizadas);
      }
    }

    this.eliminando.set(false);
    this.cerrarModalBorrar();
  }
}