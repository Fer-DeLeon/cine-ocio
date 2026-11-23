import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import html2pdf from 'html2pdf.js'; 

@Component({
  selector: 'app-panel-admin',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './panel-admin.html',
  styleUrl: './panel-admin.css'
})
export class PanelAdminComponent implements OnInit {
  http = inject(HttpClient);
  supabase = inject(SupabaseService);
  alerta = inject(AlertaService); 
  cdr = inject(ChangeDetectorRef);
  route = inject(ActivatedRoute);

  menuAbierto: string = '';
  descuentoPrimeraCompra: number = 20;
  nuevoDescuentoEdad: number = 0;
  nuevaEdadMinima: number = 50;
  precioComboDestacado: number = 5000; 
  precioComun: number = 16000;
  puntosComun: number = 32000;
  precioVip: number = 25000;
  puntosVip: number = 50000;
  precioDisca: number = 8000;
  puntosDisca: number = 16000;

  busqueda = '';
  peliculaEncontrada: any = null; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e'; 

  pestanaPuntos: 'entradas' | 'candy' = 'entradas';
  listaProductosCandyPuntos: any[] = [];
  itemPuntosSeleccionado: any = null;
  nuevoValorPuntos: number = 0;

  listaEntradasPuntos = [
    { id: 'comun', nombre: 'Entrada Común', puntos: 500 },
    { id: 'vip', nombre: 'Entrada VIP', puntos: 700 }
  ];

  reporteDiario: any[] = [];
  totalHistorico: number = 0;
  entradasHistoricas: number = 0;

  peliculasEnCartelera: any[] = [];
  peliculaPreventaSeleccionada: any = null;
  porcentajePreventaAsignado: number = 0;

  logsActividad: any[] = [];
  cargandoLogs = false;

  propuestasPendientes: any[] = [];
  rolActual: string = '';

  emailAsignarRol: string = '';
  rolSeleccionado: string = '';

  filasDeEspera: any[] = [];

  // Configurar permisos de roles
  rolesConfigurables: any[] = [];
  catalogoPermisos: any[] = [];
  matrizPermisos: { [rol: string]: { [permiso: string]: boolean } } = {};
  cargandoPermisosRoles = false;
  guardandoPermisosRoles = false;
  nombreRolNuevo = '';
  creandoRol = false;

  // Roles creados por el admin (los que no son de los 7 originales), para el desplegable de "Asignar roles"
  rolesNuevos: any[] = [];

  async toggleAcordeon(menu: string) {
    if (this.menuAbierto === menu) {
      this.menuAbierto = '';
    } else {
      this.menuAbierto = menu;
      
      if (menu === 'puntos') {
        this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
      }
      if (menu === 'reportes') {
        await this.generarReporteDiario();
      }
      if (menu === 'actividades') {
        await this.cargarLogs();
      }
      if (menu === 'propuestas') {
        this.propuestasPendientes = await this.supabase.getPropuestasPendientes();
      }
      if (menu === 'salaEspera') {
        await this.cargarFilasDeEspera();
      }
      if (menu === 'configurarRoles') {
        await this.cargarConfiguracionRoles();
      }
      if (menu === 'asignarRoles') {
        await this.cargarRolesNuevos();
      }
      if (menu === 'precioPreventa') {
        const todasLasPeliculas = await this.supabase.getPeliculas();
        
      
        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        
        this.peliculasEnCartelera = todasLasPeliculas.filter((p: any) => {
          if (!p.fecha_estreno) return false;
          
          const fechaEstreno = new Date(p.fecha_estreno + 'T00:00:00');
          
          return fechaEstreno > hoy;
          
        });
        this.cdr.detectChanges();
      }
    }
  } 

  async ngOnInit() {
    this.rolActual = this.supabase.rolDelUsuario;
    await this.supabase.cargarConfiguraciones();
    this.descuentoPrimeraCompra = this.supabase.descuentoGlobal(); 
    this.nuevoDescuentoEdad = this.supabase.descuentoEdad();
    this.nuevaEdadMinima = this.supabase.edadMinima();
    this.precioComun = this.supabase.precioComun();
    this.puntosComun = this.supabase.puntosComun();
    this.precioVip = this.supabase.precioVip();
    this.puntosVip = this.supabase.puntosVip();
    this.precioDisca = this.supabase.precioDisca();
    this.puntosDisca = this.supabase.puntosDisca();
    this.precioComboDestacado = this.supabase.precioComboDestacado();
    this.cargarListaCandy();
    this.route.queryParams.subscribe(params => {
    if (params['tituloPropuesto']) {
      this.menuAbierto = 'agregarPelicula';
      this.busqueda = params['tituloPropuesto'];
      this.buscarEnApiExterna();
      this.cdr.detectChanges();
    }
  });
    
  }

  buscarEnApiExterna() {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${this.apiKey}&query=${this.busqueda}&language=es-ES`;
    
    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        this.peliculaEncontrada = respuesta.results[0];
        
        const detallesUrl = `https://api.themoviedb.org/3/movie/${this.peliculaEncontrada.id}?api_key=${this.apiKey}&language=es-ES&append_to_response=release_dates`;
        
        this.http.get<any>(detallesUrl).subscribe((detalles: any) => {
          this.peliculaEncontrada.duracionReal = detalles.runtime;

          let certificacionFinal = 'ATP';
          
          if (detalles.release_dates && detalles.release_dates.results) {
            let certString = '';
            
            const encontrarCertValida = (paisData: any) => {
              if (!paisData || !paisData.release_dates) return '';
              const releaseValido = paisData.release_dates.find((d: any) => d.certification && d.certification.trim() !== '');
              return releaseValido ? releaseValido.certification.trim() : '';
            };

            const certAR = detalles.release_dates.results.find((r: any) => r.iso_3166_1 === 'AR');
            certString = encontrarCertValida(certAR);

            if (!certString) {
              const certUS = detalles.release_dates.results.find((r: any) => r.iso_3166_1 === 'US');
              certString = encontrarCertValida(certUS);
            }

            if (!certString) {
              for (const pais of detalles.release_dates.results) {
                certString = encontrarCertValida(pais);
                if (certString) break; 
              }
            }

            if (certString) {
              certString = certString.toUpperCase();
              
              const clasificaciones13 = ['13', '+13', '16', '+16', 'PG-13', '12', '14', '12A', '15', 'B', 'B15', 'M', 'T'];
              const clasificaciones18 = ['18', '+18', 'R', 'NC-17', '18A', 'C', 'D', 'MA15+', 'A', 'R18'];

              if (clasificaciones13.includes(certString)) {
                certificacionFinal = '+13';
              } else if (clasificaciones18.includes(certString)) {
                certificacionFinal = '+18';
              }
            }
          }
          
          this.peliculaEncontrada.restriccion_edad = certificacionFinal;
        });

      } else {
        this.peliculaEncontrada = null;
        this.alerta.mostrar('No se encontraron películas con ese nombre.', 'info');
      }
    });
  } 


  async guardarEnCineOcio() {
    if (!this.peliculaEncontrada) return;

    const tmdbGeneros: { [key: number]: string } = {
      28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia",
      80: "Crimen", 99: "Documental", 18: "Drama", 10751: "Familia",
      14: "Fantasía", 36: "Historia", 27: "Terror", 10402: "Música",
      9648: "Misterio", 10749: "Romance", 878: "Ciencia Ficción",
      10770: "Película de TV", 53: "Suspense", 10752: "Bélica", 37: "Western"
    };

    let fechaEstrenoFinal = null;
    
    if (this.peliculaEncontrada.release_date) {
      const fechaTMDB = new Date(this.peliculaEncontrada.release_date+ 'T00:00:00');
      const diaSemana = fechaTMDB.getDay(); 
      
      if (diaSemana!== 4) {
        const diferencia = 4 - diaSemana;
        fechaTMDB.setDate(fechaTMDB.getDate() + diferencia);
      }
      fechaEstrenoFinal = fechaTMDB.toISOString().split('T')[0];
    }

    const nuevaPelicula = {
      titulo: this.peliculaEncontrada.title,
      sinopsis: this.peliculaEncontrada.overview,
      imagen: `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      banner: this.peliculaEncontrada.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${this.peliculaEncontrada.backdrop_path}` 
        : `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      duracion: this.peliculaEncontrada.duracionReal,
      genero: this.peliculaEncontrada.genre_ids && this.peliculaEncontrada.genre_ids.length > 0
        ? this.peliculaEncontrada.genre_ids.map((id: number) => tmdbGeneros[id]).join(', ')
        : 'Sin especificar',
      fecha_estreno: fechaEstrenoFinal,
      restriccion_edad: this.peliculaEncontrada.restriccion_edad
    };

    const exito = await this.supabase.insertarPelicula(nuevaPelicula);
    if (exito) {
      this.alerta.mostrar('¡Película agregada exitosamente a la cartelera!', 'exito');
      this.peliculaEncontrada = null; 
      this.busqueda = '';
    }
  }

  async cargarListaCandy() {
    this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
  }

  async guardarPrecioCombo() {
    try {
      await this.supabase.actualizarPrecioCombo(this.precioComboDestacado);
      this.alerta.mostrar(`¡Precio del combo destacado actualizado a $${this.precioComboDestacado} en la base de datos!`, 'exito');
    } catch (error) {
      this.alerta.mostrar('Hubo un error al actualizar el precio del combo.', 'error');
    }
  }

  async guardarDescuento() {
    try {
      await this.supabase.actualizarDescuentoGlobal(this.descuentoPrimeraCompra);
      this.alerta.mostrar(`¡Descuento actualizado exitosamente al ${this.descuentoPrimeraCompra}%!`, 'exito');
    } catch (error) {
      this.alerta.mostrar('Hubo un error al actualizar el descuento.', 'error');
    }
  }

  async guardarConfiguracionEdad() {
    try {
      const descuento = Number(this.nuevoDescuentoEdad);
      const edad = Number(this.nuevaEdadMinima);

      await this.supabase.actualizarDescuentoEdad(descuento, edad);
      this.alerta.mostrar('¡Descuento automático por edad actualizado correctamente!', 'exito');
    } catch (error) {
      this.alerta.mostrar('Hubo un error al actualizar la edad. Mirá la consola para más detalles.', 'error');
    }
  }

  autoCalcularPuntos(tipo: string) {
    if (tipo === 'comun') this.puntosComun = this.precioComun * 2;
    if (tipo === 'vip') this.puntosVip = this.precioVip * 2;
    if (tipo === 'disca') this.puntosDisca = this.precioDisca * 2;
  }

  async guardarPreciosEntradas() {
    try {
      const datos = {
        precio_comun: this.precioComun,
        puntos_comun: this.puntosComun,
        precio_vip: this.precioVip,
        puntos_vip: this.puntosVip,
        precio_discapacitados: this.precioDisca,
        puntos_discapacitados: this.puntosDisca
      };
      
      await this.supabase.actualizarPreciosEntradas(datos);
      this.alerta.mostrar('¡Precios y puntos de entradas actualizados correctamente!', 'exito');
    } catch (error) {
      console.error(error);
      this.alerta.mostrar('Hubo un error al guardar la configuración de entradas.', 'error');
    }
  }

  async generarReporteDiario() {
    const tickets = await this.supabase.getReporteFacturacion();
    const agrupado: { [fecha: string]: { total: number, cantidad: number } } = {};

    this.totalHistorico = 0;
    this.entradasHistoricas = 0;

    tickets.forEach((t: any) => {
      const campoFecha = t.fecha_compra || t.created_at;
      const fecha = campoFecha ? campoFecha.split('T')[0] : 'Sin Fecha';

      if (!agrupado[fecha]) {
        agrupado[fecha] = { total: 0, cantidad: 0 };
      }
      
      const entradas = this.supabase.contarEntradas(t);   // 1 ticket con 4 butacas = 4 entradas

      agrupado[fecha].total += (t.total || 0);
      agrupado[fecha].cantidad += entradas;

      this.totalHistorico += (t.total || 0);
      this.entradasHistoricas += entradas;
    });

    this.reporteDiario = Object.keys(agrupado).map(fecha => ({
      fecha,
      cantidad: agrupado[fecha].cantidad,
      facturacion: agrupado[fecha].total
    })).sort((a, b) => b.fecha.localeCompare(a.fecha));

    this.cdr.detectChanges();
  }

  descargarReporte(formato: string) {
    if (formato === 'pdf') {
      const elemento = document.getElementById('tabla-reporte-pdf');
      if (!elemento) return;

      const opcionesPdf: any = {
        margin: 10,
        filename: 'Reporte_Facturacion_CineOcio.pdf',
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      html2pdf().set(opcionesPdf).from(elemento).save();
    } 
    else if (formato === 'excel') {
      let csv = 'Fecha;Entradas vendidas;Facturacion Total ($)\n';
      
      this.reporteDiario.forEach(fila => {
        csv += `${fila.fecha};${fila.cantidad};${fila.facturacion}\n`;
      });
      csv += `TOTAL HISTORICO;${this.entradasHistoricas};${this.totalHistorico}\n`;

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Reporte_Facturacion_CineOcio.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    }
  }

  async cargarLogs() {
    this.cargandoLogs = true;
    this.logsActividad = await this.supabase.getLogsActividad();
    this.cargandoLogs = false;
    this.cdr.detectChanges();
  }

  seleccionarPeliculaPreventa(event: any) {
    const id = event.target.value;
    this.peliculaPreventaSeleccionada = this.peliculasEnCartelera.find((p: any) => p.id == id);

    if (this.peliculaPreventaSeleccionada) {
      // Si ya tiene un porcentaje guardado lo mostramos; si no, 0 (sin descuento)
      this.porcentajePreventaAsignado = Number(this.peliculaPreventaSeleccionada.descuento_preventa) || 0;
    }
  }

  // Vista previa para que el admin vea cómo quedan los precios con el % elegido
  precioConPreventa(precioLista: number): number {
    return Math.round(precioLista * (1 - (Number(this.porcentajePreventaAsignado) || 0) / 100));
  }

  async guardarPorcentajePreventa() {
    const porcentaje = Number(this.porcentajePreventaAsignado);
    if (isNaN(porcentaje) || porcentaje < 0 || porcentaje > 100) {
      this.alerta.mostrar('El descuento de preventa tiene que estar entre 0 y 100%.', 'error');
      return;
    }

    try {
      await this.supabase.actualizarDescuentoPreventa(
        this.peliculaPreventaSeleccionada.id,
        porcentaje,
        this.peliculaPreventaSeleccionada.titulo
      );
      this.peliculaPreventaSeleccionada.descuento_preventa = porcentaje;
      this.alerta.mostrar(`¡Descuento de preventa actualizado a ${porcentaje}%!`, 'exito');
    } catch (error) {
      this.alerta.mostrar('Error al guardar el descuento de preventa.', 'error');
    }
  }

  async aceptarPropuesta(propuesta: any) {
    try {
      // Actualizamos la base de datos silenciosamente
      await this.supabase.actualizarEstadoPropuesta(propuesta.id, 'aceptada');
      
      // Quitamos la propuesta de la lista de revisión
      this.propuestasPendientes = this.propuestasPendientes.filter(p => p.id !== propuesta.id);
      
      // Abrimos la pestaña de agregar y preescribimos el título
      this.menuAbierto = 'agregarPelicula';
      this.busqueda = propuesta.titulo;
      
      // Disparamos la búsqueda en TMDB sin mostrar alertas
      this.buscarEnApiExterna();
      
    } catch (error) {
      this.alerta.mostrar('Error al aceptar la propuesta.', 'error');
    }
  }

  async rechazarPropuesta(id: number) {
    const confirmar = await this.alerta.confirmar('¿Estás seguro de rechazar esta propuesta?');
    if (!confirmar) return;

    try {
      await this.supabase.actualizarEstadoPropuesta(id, 'rechazada');
      this.alerta.mostrar('Propuesta rechazada.', 'info');
      this.propuestasPendientes = this.propuestasPendientes.filter(p => p.id !== id);
    } catch (error) {
      this.alerta.mostrar('Error al rechazar la propuesta.', 'error');
    }
  }

  async asignarRol() {
    if (!this.emailAsignarRol || !this.rolSeleccionado) {
      this.alerta.mostrar('Completá el email y seleccioná un rol.', 'info');
      return;
    }

    try {
      await this.supabase.actualizarRolUsuarioPorEmail(this.emailAsignarRol, this.rolSeleccionado);
      this.alerta.mostrar('¡Rol actualizado con éxito!', 'exito');
      this.emailAsignarRol = '';
      this.rolSeleccionado = '';
    } catch (error: any) {
      if (error.message === 'Usuario no encontrado') {
        this.alerta.mostrar('No existe un usuario registrado con ese email.', 'error');
      } else {
        this.alerta.mostrar('Ocurrió un error al actualizar el rol.', 'error');
      }
    }
  }

  // ===== CONFIGURAR PERMISOS DE ROLES =====

  async cargarConfiguracionRoles() {
    this.cargandoPermisosRoles = true;
    this.cdr.detectChanges();

    const [roles, catalogo, asignaciones] = await Promise.all([
      this.supabase.getRoles(),
      this.supabase.getCatalogoPermisos(),
      this.supabase.getTodosLosRolPermisos()
    ]);

    this.rolesConfigurables = roles;
    this.catalogoPermisos = catalogo;

    // Armamos la matriz { rol: { permiso: true/false } } para las casillas
    const matriz: { [rol: string]: { [permiso: string]: boolean } } = {};
    for (const rol of roles) {
      matriz[rol.nombre] = {};
      for (const permiso of catalogo) matriz[rol.nombre][permiso.codigo] = false;
    }
    for (const fila of asignaciones) {
      if (matriz[fila.rol]) matriz[fila.rol][fila.permiso] = true;
    }
    this.matrizPermisos = matriz;

    this.cargandoPermisosRoles = false;
    this.cdr.detectChanges();
  }

  async cargarRolesNuevos() {
    const roles = await this.supabase.getRoles();
    this.rolesNuevos = roles.filter((r: any) => !SupabaseService.ROLES_BASE.includes(r.nombre));
    this.cdr.detectChanges();
  }

  async crearRolNuevo() {
    if (!this.nombreRolNuevo.trim()) {
      this.alerta.mostrar('Escribí el nombre del rol nuevo.', 'info');
      return;
    }

    this.creandoRol = true;
    this.cdr.detectChanges();
    try {
      const rol = await this.supabase.crearRol(this.nombreRolNuevo);
      this.alerta.mostrar(`¡Rol "${rol.etiqueta}" creado! Marcale sus permisos en la grilla y guardá.`, 'exito');
      this.nombreRolNuevo = '';
      await this.cargarConfiguracionRoles();
      await this.cargarRolesNuevos();
    } catch (error: any) {
      console.error('Error al crear el rol:', error);
      this.alerta.mostrar(error?.message || 'No se pudo crear el rol.', 'error');
    } finally {
      this.creandoRol = false;
      this.cdr.detectChanges();
    }
  }

  togglePermisoRol(rol: string, permiso: string, event: Event) {
    if (rol === 'admin') return;   // el Administrador General siempre tiene todo
    this.matrizPermisos[rol][permiso] = (event.target as HTMLInputElement).checked;
  }

  async guardarPermisosRoles() {
    const confirmar = await this.alerta.confirmar('¿Guardar los permisos de los roles? Los usuarios verán los cambios la próxima vez que inicien sesión o recarguen la página.');
    if (!confirmar) return;

    this.guardandoPermisosRoles = true;
    this.cdr.detectChanges();

    try {
      let cambios = 0;
      for (const rol of this.rolesConfigurables) {
        if (rol.nombre === 'admin') continue;
        const marcados = Object.keys(this.matrizPermisos[rol.nombre]).filter(p => this.matrizPermisos[rol.nombre][p]);
        const resultado = await this.supabase.guardarPermisosDeRol(rol.nombre, marcados, rol.etiqueta);
        cambios += resultado.agregados + resultado.quitados;
      }

      this.alerta.mostrar(
        cambios > 0 ? '¡Permisos de los roles actualizados correctamente!' : 'No había cambios para guardar.',
        cambios > 0 ? 'exito' : 'info'
      );
      await this.cargarConfiguracionRoles();
    } catch (error) {
      console.error('Error guardando permisos:', error);
      this.alerta.mostrar('Hubo un error al guardar los permisos. Revisá que tengas rol de Administrador General.', 'error');
    } finally {
      this.guardandoPermisosRoles = false;
      this.cdr.detectChanges();
    }
  }

  async cargarFilasDeEspera() {
    const { data, error } = await this.supabase.Sup
      .from('lista_espera')
      .select('*')
      .eq('estado', 'en_espera');

    if (error || !data) {
      this.filasDeEspera = [];
      return;
    }

    // Agrupamos por función para contar cuántos hay en cada una
    const agrupado: any = {};
    data.forEach((item: any) => {
      const clave = `${item.pelicula}-${item.dia}-${item.horario}-${item.sala}`;
      if (!agrupado[clave]) {
        agrupado[clave] = {
          pelicula: item.pelicula,
          dia: item.dia,
          horario: item.horario,
          sala: item.sala,
          cantidad: 0
        };
      }
      agrupado[clave].cantidad++;
    });

    this.filasDeEspera = Object.values(agrupado);
    this.cdr.detectChanges();
  }
}