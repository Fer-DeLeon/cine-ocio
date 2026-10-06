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
  salaSeleccionada = signal<string>('Sala 1');
  peliculasCartelera = signal<any[]>([]);
  guardandoFechas = signal<boolean>(false);
  mensajeFechas = signal<boolean>(false);
  mostrarModalBorrar = signal<boolean>(false);
  itemABorrar = signal<any>(null);
  eliminando = signal<boolean>(false);

  // Variables para la Distribución de Butacas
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

  get funcionesDeLaSala() {
    let lista: any[] = [];
    const salaFiltro = this.salaSeleccionada();

    for (let peli of this.peliculasCartelera()) {
      if (!peli.funciones) continue;

      for (let func of peli.funciones) {
        
        // Usamos un índice tradicional (for con 'i') para poder modificar el dato si es viejo
        for (let i = 0; i < func.horarios.length; i++) {
          let hor = func.horarios[i];

          // --- PARCHE DE COMPATIBILIDAD ---
          // Si el dato viejo es un string (ej: "20:00"), lo transformamos al formato nuevo
          if (typeof hor === 'string') {
            hor = { hora: hor, sala: 'Sala 1' };
            func.horarios[i] = hor; // Reemplazamos el string viejo por el objeto nuevo en la memoria
          }
          // --------------------------------

          // Ahora sí, filtramos con seguridad
          if (hor.sala === salaFiltro) {
            lista.push({
              peliculaId: peli.id,
              peliculaData: peli, // Referencia para guardar después
              titulo: peli.titulo,
              idioma: func.idioma,
              formato: func.formato,
              horarioRef: hor // ¡Referencia directa al objeto para modificar las fechas!
            });
          }
        }
      }
    }
    return lista.sort((a, b) => a.horarioRef.hora.localeCompare(b.horarioRef.hora));
  }

  // Guarda masivamente las fechas modificadas en todas las películas afectadas
  async guardarFechas() {
    this.guardandoFechas.set(true);
    
    // Extraemos solo las películas que fueron modificadas (sin duplicados)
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

    // 1. Buscamos la película en nuestro arreglo local
    const peliIndex = this.peliculasCartelera().findIndex(p => p.id === item.peliculaId);
    if (peliIndex === -1) return;

    // Hacemos una copia profunda de sus funciones para no romper la vista hasta que se guarde
    const peli = this.peliculasCartelera()[peliIndex];
    const funcionesCopia = JSON.parse(JSON.stringify(peli.funciones));

    // 2. Buscamos el bloque de idioma/formato exacto
    const funcIndex = funcionesCopia.findIndex((f: any) => f.idioma === item.idioma && f.formato === item.formato);
    if (funcIndex !== -1) {
      
      // 3. Filtramos (eliminamos) el horario exacto que coincide con la hora y sala
      funcionesCopia[funcIndex].horarios = funcionesCopia[funcIndex].horarios.filter(
        (h: any) => !(h.hora === item.horarioRef.hora && h.sala === item.horarioRef.sala)
      );

      // (Opcional) Si la película se quedó sin horarios en ese idioma/formato, borramos el bloque entero
      if (funcionesCopia[funcIndex].horarios.length === 0) {
        funcionesCopia.splice(funcIndex, 1);
      }

      // 4. Mandamos a guardar a Supabase
      const exito = await this.supabase.actualizarFuncionesPelicula(peli.id, funcionesCopia);

      if (exito) {
        // 5. Actualizamos el estado local para que la fila desaparezca en tiempo real
        const peliculasActualizadas = [...this.peliculasCartelera()];
        peliculasActualizadas[peliIndex].funciones = funcionesCopia;
        this.peliculasCartelera.set(peliculasActualizadas);
      }
    }

    this.eliminando.set(false);
    this.cerrarModalBorrar();
  }
}