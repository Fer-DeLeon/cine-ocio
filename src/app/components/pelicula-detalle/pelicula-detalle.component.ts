import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { Router } from '@angular/router';
import { AlertaService } from '../../../services/alerta.service';

@Component({
  selector: 'app-pelicula-detalle',
  standalone: true,
  imports: [CommonModule, RouterModule, BotonVolverComponent],
  templateUrl: './pelicula-detalle.component.html',
  styleUrl: './pelicula-detalle.component.css'
})
export class PeliculaDetalleComponent implements OnInit {
  cdr = inject(ChangeDetectorRef);
  route = inject(ActivatedRoute);
  supabase = inject(SupabaseService);
  router = inject(Router);
  alerta = inject(AlertaService);
  
  pelicula: any; 
  cargando = true; 
  mostrarComentarios = false;
  estrellas = [1, 2, 3, 4, 5];
  esPreventaVisual = false;
  fechaEstrenoVisual = '';

  idiomasDisponibles: string[] = [];
  formatosDisponibles: string[] = [];
  
  horariosDisponibles: {hora: string, sala: string}[] = []; 
  
  idiomaSeleccionado: string = '';
  formatoSeleccionado: string = '';
  
  horarioSeleccionado: any = null; 

  diasDisponibles: { valor: Date, formatoTexto: string }[] = [];

  ventaHabilitada = true;
  fechaAperturaVenta = '';
  diaSeleccionado: Date | null = null;
  diaTextoSeleccionado: string = '';

  funcionesCanceladas: any[] = [];

  async ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      const idNumerico = Number(idParam); 
      this.pelicula = await this.supabase.getPeliculaById(idNumerico as any);
      
        if (this.pelicula) {
        const { data: canceladas } = await this.supabase.Sup
          .from('funciones_canceladas')
          .select('*')
          .eq('pelicula_id', idNumerico);
        
        if (canceladas) {
          this.funcionesCanceladas = canceladas;
        }

        this.pelicula.calificacionPromedio = 4;
        this.pelicula.comentarios = [];

        const resenasDB = await this.supabase.getResenasPorPelicula(this.pelicula.titulo);
        
        if (resenasDB && resenasDB.length > 0) {
          const sumaTotal = resenasDB.reduce((acumulador: number, actual: any) => acumulador + actual.estrellas, 0);
          this.pelicula.calificacionPromedio = Math.round(sumaTotal / resenasDB.length);
          
          this.pelicula.comentarios = resenasDB.map((r: any) => ({
            id: r.id,
            usuario: r.usuario_nombre,
            texto: r.comentario
          }));
        } else {
          this.pelicula.calificacionPromedio = 0; 
          this.pelicula.comentarios = [];
        }

        if (this.pelicula.fecha_estreno) {
          const fechaEstreno = new Date(this.pelicula.fecha_estreno + 'T00:00:00');
          const hoy = new Date();
          hoy.setHours(0, 0, 0, 0);
          
          if (fechaEstreno > hoy) {
            this.esPreventaVisual = true;
            this.fechaEstrenoVisual = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(fechaEstreno);
          }
        }
        this.procesarFunciones();
      }
    }
    
    this.generarDiasSemanaCine(); 
    this.cargando = false; 
    this.cdr.detectChanges();
  }

  generarDiasSemanaCine() {
    let fechaInicio = new Date();
    fechaInicio.setHours(0, 0, 0, 0);

    // La venta abre 7 días antes del estreno (preventa). Antes de eso no se puede comprar.
    this.ventaHabilitada = true;
    this.fechaAperturaVenta = '';

    if (this.pelicula && this.pelicula.fecha_estreno) {
      const fechaEstreno = new Date(this.pelicula.fecha_estreno + 'T00:00:00');

      const aperturaVenta = new Date(fechaEstreno);
      aperturaVenta.setDate(aperturaVenta.getDate() - SupabaseService.DIAS_PREVENTA);

      if (fechaInicio < aperturaVenta) {
        this.ventaHabilitada = false;
        this.fechaAperturaVenta = new Intl.DateTimeFormat('es-AR', {
          weekday: 'long', day: 'numeric', month: 'long'
        }).format(aperturaVenta);
        this.diasDisponibles = [];
        return;
      }

      if (fechaEstreno > fechaInicio) {
        fechaInicio = fechaEstreno;
      }
    }

    const formatter = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      weekday: 'long', 
      day: 'numeric', 
      month: 'short'
    });

    let diaIterador = new Date(fechaInicio);
    let opciones = [];

    while (true) {
      opciones.push({
        valor: new Date(diaIterador),
        formatoTexto: formatter.format(diaIterador).toUpperCase()
      });

      if (diaIterador.getDay() === 3) {
        break; 
      }
      diaIterador.setDate(diaIterador.getDate() + 1);
    }

    this.diasDisponibles = opciones;
  }

  procesarFunciones() {
    if (this.pelicula && this.pelicula.funciones) {
      this.idiomasDisponibles = [...new Set<string>(this.pelicula.funciones.map((f: any) => f.idioma))];
    }
  }

  seleccionarIdioma(idioma: string) {
    this.idiomaSeleccionado = idioma;
    this.formatoSeleccionado = '';
    this.horarioSeleccionado = null;
    
    const funcionesFiltradas = this.pelicula.funciones.filter((f: any) => f.idioma === idioma);
    
    this.formatosDisponibles = [...new Set<string>(funcionesFiltradas.map((f: any) => f.formato))];
    this.horariosDisponibles = [];
  }

  seleccionarFormato(formato: string) {
    this.formatoSeleccionado = formato;
    this.horarioSeleccionado = null;

    const funcionesCoincidentes = this.pelicula.funciones.filter(
      (f: any) => f.idioma === this.idiomaSeleccionado && f.formato === formato
    );
    
    if (funcionesCoincidentes.length > 0) {
      let todosLosHorarios: any[] = [];
      funcionesCoincidentes.forEach((funcion: any) => {
        if (funcion.horarios) {
          const horariosConvertidos = funcion.horarios.map((h: any) => {
            return typeof h === 'string' ? { hora: h, sala: 'Sala 1' } : h;
          });
          todosLosHorarios = [...todosLosHorarios, ...horariosConvertidos];
        }
      });


      if (this.diaSeleccionado) {
        const d = this.diaSeleccionado;
        const diaIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        todosLosHorarios = todosLosHorarios.filter((h: any) =>
          (!h.fecha_inicio || h.fecha_inicio <= diaIso) &&
          (!h.fecha_fin || diaIso <= h.fecha_fin)
        );
      }

      const horariosUnicos = todosLosHorarios.filter((horario, index, self) =>
        index === self.findIndex((t) => (t.hora === horario.hora))
      );

      let horariosValidos = horariosUnicos.sort((a, b) => a.hora.localeCompare(b.hora));

      if (this.diaSeleccionado) {
        // 1. FILTRO DE FUNCIONES CANCELADAS
        const formatter = new Intl.DateTimeFormat('es-AR', {
          timeZone: 'America/Argentina/Buenos_Aires',
          weekday: 'long', day: 'numeric', month: 'short'
        });
        const fechaTexto = formatter.format(this.diaSeleccionado).toUpperCase().replace(/\./g, '');

        horariosValidos = horariosValidos.filter((h: any) => {
          const estaCancelada = this.funcionesCanceladas.some(fc => 
            fc.fecha === fechaTexto && 
            fc.horario === h.hora && 
            fc.sala === h.sala
          );
          return !estaCancelada; 
        });

        // 2. FILTRO DE HORARIOS VENCIDOS EN EL DÍA ACTUAL
        const ahora = new Date();
        const esHoy = this.diaSeleccionado.getDate() === ahora.getDate() &&
                      this.diaSeleccionado.getMonth() === ahora.getMonth() &&
                      this.diaSeleccionado.getFullYear() === ahora.getFullYear();

        if (esHoy) {
          const horaActual = ahora.getHours();
          const minutoActual = ahora.getMinutes();

          horariosValidos = horariosValidos.filter((h: any) => {
            const partes = h.hora.split(':');
            const horaFuncion = parseInt(partes[0], 10);
            const minutoFuncion = parseInt(partes[1], 10);

            if (horaFuncion > horaActual) return true;
            if (horaFuncion === horaActual && minutoFuncion > minutoActual) return true;
            return false; 
          });
        }
      }
      this.horariosDisponibles = horariosValidos;
    } else {
      this.horariosDisponibles = [];
    }
  }

  seleccionarHorario(horarioObjeto: any) {
    this.horarioSeleccionado = horarioObjeto;
  }

  seleccionarDia(dia: Date, texto: string) {
    this.diaSeleccionado = dia;
    this.diaTextoSeleccionado = texto;
    this.idiomaSeleccionado = '';
    this.formatoSeleccionado = '';
    this.horarioSeleccionado = null; 
  }

  /**
   * Restricción de edad: si el usuario está REGISTRADO y no tiene la edad mínima de la película,
   * no puede comprar. (Al anónimo no se le puede verificar la edad: lo controla el empleado en la puerta.)
   */
  private async cumpleEdadMinima(): Promise<boolean> {
    const edadMinima = this.supabase.edadMinimaPelicula(this.pelicula);
    if (edadMinima === 0) return true;   // película apta para todo público

    const sesion = await this.supabase.obtenerSesion();
    if (!sesion?.user?.id) return true;  // anónimo

    const perfil = this.supabase.usuarioActual?.id === sesion.user.id
      ? this.supabase.usuarioActual
      : await this.supabase.getPerfilUsuario(sesion.user.id);

    const edad = this.supabase.calcularEdad(perfil?.fecha_nacimiento);
    if (edad !== null && edad < edadMinima) {
      this.alerta.mostrar(`Película para mayor de ${edadMinima} años. Usted no tiene la edad necesaria para comprar estas entradas.`, 'error');
      return false;
    }
    return true;
  }

  async continuarCompra() {
    if (!this.ventaHabilitada) return;   // todavía no abrió la preventa
    if (!(await this.cumpleEdadMinima())) return;
    if (this.diaTextoSeleccionado && this.idiomaSeleccionado && this.formatoSeleccionado && this.horarioSeleccionado) {
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        pelicula: this.pelicula,
        dia: this.diaTextoSeleccionado,
        idioma: this.idiomaSeleccionado,
        formato: this.formatoSeleccionado,
        horario: this.horarioSeleccionado.hora,
        sala: this.horarioSeleccionado.sala
      }));

      this.router.navigate(['/sala-cine']);
    }
  }

  async comprarComboDestacado() {
    if (!this.ventaHabilitada) return;   // todavía no abrió la preventa
    if (!(await this.cumpleEdadMinima())) return;
    if (this.diaTextoSeleccionado && this.idiomaSeleccionado && this.formatoSeleccionado && this.horarioSeleccionado) {
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        pelicula: this.pelicula,
        dia: this.diaTextoSeleccionado,
        idioma: this.idiomaSeleccionado,
        formato: this.formatoSeleccionado,
        horario: this.horarioSeleccionado.hora,
        sala: this.horarioSeleccionado.sala
      }));

      this.router.navigate(['/sala-cine'], { queryParams: { promo: 'combo-destacado' } });
    }
  }
  
  toggleComentarios() {
    this.mostrarComentarios = !this.mostrarComentarios;
  }
}