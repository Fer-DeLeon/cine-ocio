import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { SelectorDiaComponent } from '../selector-dia/selector-dia';

@Component({
  selector: 'app-panel-supervisor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, SelectorDiaComponent],
  templateUrl: './panel-supervisor.html',
  styleUrl: './panel-supervisor.css'
})
export class PanelSupervisorComponent implements OnInit {
  supabase = inject(SupabaseService);
  location = inject(Location);
  alertaService = inject(AlertaService);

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

  fechaCancelacion = signal<string>(this.hoyIso());

  // Cronograma: qué fecha se está editando (fila + campo). Se despliega el selector debajo de la fila.
  editandoRef: any = null;
  editandoCampo: 'fecha_inicio' | 'fecha_fin' | null = null;

  /** Hoy en formato 'YYYY-MM-DD' en hora LOCAL (toISOString usa UTC y después de las 21 hs daba "mañana"). */
  hoyIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  formatearFecha(iso: string | null | undefined, textoVacio = 'Sin fecha'): string {
    return SelectorDiaComponent.formatear(iso, textoVacio);
  }

  abrirEditorFecha(item: any, campo: 'fecha_inicio' | 'fecha_fin') {
    const yaAbierto = this.editandoRef === item.horarioRef && this.editandoCampo === campo;
    this.editandoRef = yaAbierto ? null : item.horarioRef;
    this.editandoCampo = yaAbierto ? null : campo;
  }

  elegirFecha(item: any, campo: 'fecha_inicio' | 'fecha_fin', iso: string | null) {
    item.horarioRef[campo] = iso;

    // Si el nuevo inicio queda después del fin, el fin se borra para no dejar un rango inválido
    const { fecha_inicio, fecha_fin } = item.horarioRef;
    if (campo === 'fecha_inicio' && fecha_inicio && fecha_fin && fecha_fin < fecha_inicio) {
      item.horarioRef.fecha_fin = null;
      this.alertaService.mostrar('La fecha de fin quedaba antes del nuevo inicio, así que se borró. Elegila de nuevo.', 'info');
    }

    this.editandoRef = null;
    this.editandoCampo = null;
  }

  /** Primer día que se puede suspender: hoy, o el inicio de la función si todavía no empezó. */
  get minimoSuspension(): string {
    const inicio = this.itemABorrar()?.horarioRef?.fecha_inicio;
    const hoy = this.hoyIso();
    return inicio && inicio > hoy ? inicio : hoy;
  }

  /** Último día que se puede suspender: el fin de la función (si tiene). */
  get maximoSuspension(): string | null {
    return this.itemABorrar()?.horarioRef?.fecha_fin || null;
  }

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
    this.fechaCancelacion.set(this.minimoSuspension);   // por defecto, el primer día válido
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

async suspenderFuncion() {
    const item = this.itemABorrar();
    const fechaISO = this.fechaCancelacion();
    
    if (!item) return;
    if (!fechaISO) {
      this.alertaService.mostrar('Elegí el día que querés suspender.', 'info');
      return;
    }

    this.eliminando.set(true); 

    // Convertir "YYYY-MM-DD" a "DÍA, D MES"
    const [year, month, day] = fechaISO.split('-');
    const fechaObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    const formatter = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      weekday: 'long', day: 'numeric', month: 'short'
    });
    const fechaTexto = formatter.format(fechaObj).toUpperCase().replace(/\./g, '');
    
try {
      const { data, error } = await this.supabase.Sup.functions.invoke('cancelar-funcion', {
        body: {
          pelicula_id: item.peliculaId,
          pelicula_titulo: item.titulo,
          dia: fechaTexto, 
          horario: item.horarioRef.hora,
          sala: item.horarioRef.sala
        }
      });

      if (error) throw error;

      await this.supabase.registrarActividad(`Suspendió por avería: ${item.titulo} el ${fechaTexto} (${item.horarioRef.hora} hs - ${item.horarioRef.sala})`);
      
      this.alertaService.mostrar(`Función suspendida con éxito. Se realizaron ${data?.reembolsos || 0} reembolsos.`, 'exito');
      this.cerrarModalBorrar();
      
    } catch (error) {
      console.error('Error ejecutando la Edge Function:', error);

      this.alertaService.mostrar('Error al suspender la función.', 'error');
    } finally {
      this.eliminando.set(false);
    }
  }
}