import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-admin-peliculas',
  standalone: true,
  imports: [CommonModule, FormsModule, BotonVolverComponent],
  templateUrl: './admin-peliculas.html',
  styleUrl: './admin-peliculas.css'
})
export class AdminPeliculasComponent implements OnInit {
  supabase = inject(SupabaseService);
  alerta = inject(AlertaService);
  cdr = inject(ChangeDetectorRef); 

  peliculasEnCartelera: any[] = [];
  peliculaAEditar: any = null;

  idiomaSeleccionado: string = 'Castellano';
  formatoSeleccionado: string = '2D';
  
  nuevoHorario: string = '';
  horarios: any[] = []; // <-- AHORA GUARDA OBJETOS { hora, sala }

  async ngOnInit() {
    this.peliculasEnCartelera = await this.supabase.getPeliculas();
    this.cdr.detectChanges();
  }

// --- CEREBRO: ALGORITMO DE ASIGNACIÓN AUTOMÁTICA DE SALAS ---
  // Le agregamos el parámetro "formato" a la función
  encontrarSalaLibre(horaAperturaStr: string, duracionMinutos: number, formato: string): string | null {
    const horaToMinutos = (hora: string) => {
      const [h, m] = hora.split(':').map(Number);
      return h * 60 + m;
    };

    const nuevoInicio = horaToMinutos(horaAperturaStr);
    const nuevoFin = nuevoInicio + duracionMinutos + 30; // 30 min de limpieza

    // 1. Creamos la agenda de las 8 salas
    const ocupacionesPorSala: { [sala: string]: {inicio: number, fin: number}[] } = {};
    for(let i = 1; i <= 10; i++) ocupacionesPorSala[`Sala ${i}`] = [];

    // 2. Revisamos TODA la base de datos para ver qué salas están ocupadas
    for (const peli of this.peliculasEnCartelera) {
      const duracionPeli = parseInt(peli.duracion) || 120; 
      
      if (peli.funciones) {
        for (const funcion of peli.funciones) {
          for (const horario of funcion.horarios) {
            const horaStr = typeof horario === 'string' ? horario : horario.hora;
            const salaStr = typeof horario === 'string' ? 'Sala 1' : horario.sala;
            
            if (ocupacionesPorSala[salaStr]) {
              const inicio = horaToMinutos(horaStr);
              const fin = inicio + duracionPeli + 30;
              ocupacionesPorSala[salaStr].push({inicio, fin});
            }
          }
        }
      }
    }

    // Sumamos a la agenda los horarios que el admin está agregando en este momento
    for (const h of this.horarios) {
       const inicio = horaToMinutos(h.hora);
       const fin = inicio + duracionMinutos + 30;
       ocupacionesPorSala[h.sala].push({inicio, fin});
    }

    // --- NUEVA LÓGICA DE HARDWARE POR FORMATO ---
    let salaInicio = 1;
    let salaFin = 10;

    if (formato === '2D') {
      salaInicio = 1;
      salaFin = 4;   // Salas 1, 2, 3, 4
    } else if (formato === '3D') {
      salaInicio = 5;
      salaFin = 6;   // Salas 5, 6
    } else if (formato === '4D') {
      salaInicio = 7;
      salaFin = 8;   // Salas 7, 8
    } else if (formato === '5D') {
      salaInicio = 9;
      salaFin = 10;   // Salas 9, 10
    }

    // 3. Buscamos la primera sala libre, pero SOLO dentro del rango permitido para ese formato
    for (let i = salaInicio; i <= salaFin; i++) {
      const sala = `Sala ${i}`;
      const ocupaciones = ocupacionesPorSala[sala];
      
      let tieneChoque = false;
      for (const o of ocupaciones) {
        if (Math.max(nuevoInicio, o.inicio) < Math.min(nuevoFin, o.fin)) {
          tieneChoque = true;
          break; 
        }
      }

      if (!tieneChoque) {
        return sala; 
      }
    }

    return null; // Ninguna sala del hardware requerido está libre
  }
  // -------------------------------------------------------------

  agregarHorario() {
    if (!this.nuevoHorario) return;

    const yaExiste = this.horarios.find(h => h.hora === this.nuevoHorario);
    if (yaExiste) {
      this.alerta.mostrar('Este horario ya está agregado en la lista actual.', 'info');
      return;
    }

    const duracion = parseInt(this.peliculaAEditar.duracion) || 120;
    
    // Le pasamos this.formatoSeleccionado al algoritmo
    const salaAsignada = this.encontrarSalaLibre(this.nuevoHorario, duracion, this.formatoSeleccionado);

    if (!salaAsignada) {
      this.alerta.mostrar(`No hay salas ${this.formatoSeleccionado} disponibles a las ${this.nuevoHorario}. Todas tienen funciones superpuestas.`, 'error');
      return;
    }

    this.horarios.push({ hora: this.nuevoHorario, sala: salaAsignada });
    this.horarios.sort((a, b) => a.hora.localeCompare(b.hora));
    this.nuevoHorario = '';
  }

  eliminarHorario(horarioBorrar: any) {
    // Eliminamos filtrando por la hora
    this.horarios = this.horarios.filter(h => h.hora !== horarioBorrar.hora);
  }

  async guardarCambios() {
    if (this.horarios.length === 0) {
      this.alerta.mostrar('Debes agregar al menos un horario para generar la función.', 'info');
      return;
    }

    const nuevaFuncion = {
      idioma: this.idiomaSeleccionado,
      formato: this.formatoSeleccionado,
      horarios: this.horarios
    };

    const funcionesActuales = this.peliculaAEditar.funciones || [];
    funcionesActuales.push(nuevaFuncion);

    try {
      await this.supabase.actualizarFunciones(this.peliculaAEditar.id, funcionesActuales);
      this.alerta.mostrar(`¡Funciones de ${this.peliculaAEditar.titulo} actualizadas con éxito!`, 'exito');
      this.horarios = [];
    } catch (error) {
      console.error('Error al guardar:', error);
      this.alerta.mostrar('Hubo un problema al guardar las funciones.', 'error');
    }
  }

  async eliminarPelicula() {
    if (!this.peliculaAEditar) return;
    
    const confirmacion = await this.alerta.confirmar(`¿Estás seguro de que querés borrar "${this.peliculaAEditar.titulo}" de la cartelera?`);
    
    if (confirmacion) {
      try {
        await this.supabase.eliminarPelicula(this.peliculaAEditar.id);
        this.alerta.mostrar('¡Película eliminada de la cartelera!', 'exito');
        
        this.peliculasEnCartelera = await this.supabase.getPeliculas();
        
        this.peliculaAEditar = null;
        this.horarios = [];
      } catch (error) {
        this.alerta.mostrar('Hubo un problema al intentar borrar la película.', 'error');
      }
    }
  }
}
