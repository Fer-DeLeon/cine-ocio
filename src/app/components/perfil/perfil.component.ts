import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule, DatePipe } from '@angular/common'; // Agregamos DatePipe para las fechas
import { SupabaseService } from '../../../services/supabase'; 
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css',
  providers: [DatePipe] // Lo declaramos acá para usarlo en el HTML
})
export class PerfilComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef); 
  datePipe = inject(DatePipe);

  puntosTotales: number = 0;
  creditoTotal: number = 0;
  seccionAbierta: string = '';

  historialCompleto: any[] = [];
  peliculasPaginadas: any[] = [];
  
  // NUEVO: Historial de Puntos
  historialPuntosCompleto: any[] = [];
  historialPuntosPaginado: any[] = [];
  paginaActualPuntos = 1;
  totalPaginasPuntos = 1;

  ticketsActivos: any[] = []; 
  paginaActual = 1;
  itemsPorPagina = 2; // Sirve para ambas paginaciones
  totalPaginas = 1;

  usuarioId: string = '';

  ngOnInit() {
    this.cargarDatosUsuario();
  }

  async cargarDatosUsuario() {
    const sesion = await this.supabase.obtenerSesion();
    
    if (sesion?.user?.id) {
      this.usuarioId = sesion.user.id;
      const perfil = await this.supabase.getPerfilUsuario(this.usuarioId);
      
      if (perfil) {
        this.puntosTotales = perfil.puntos || 0;
        this.creditoTotal = perfil.credito || 0; 
        
        await this.cargarHistorialPeliculas(this.usuarioId);
        await this.cargarHistorialPuntos(this.usuarioId); // <-- CARGAMOS PUNTOS
        
        this.cdr.detectChanges(); 
      }
    }
  }

  // --- LÓGICA DE HISTORIAL PUNTOS ---
  async cargarHistorialPuntos(userId: string) {
    this.historialPuntosCompleto = await this.supabase.getHistorialPuntos(userId);
    this.calcularPaginacionPuntos();
  }

  calcularPaginacionPuntos() {
    this.totalPaginasPuntos = Math.ceil(this.historialPuntosCompleto.length / this.itemsPorPagina) || 1;
    const inicio = (this.paginaActualPuntos - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    this.historialPuntosPaginado = this.historialPuntosCompleto.slice(inicio, fin);
  }

  cambiarPaginaPuntos(direccion: number) {
    const nuevaPagina = this.paginaActualPuntos + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginasPuntos) {
      this.paginaActualPuntos = nuevaPagina;
      this.calcularPaginacionPuntos();
    }
  }

  // --- LÓGICA DE PELÍCULAS Y CANCELACIÓN ---
  async cargarHistorialPeliculas(userId: string) {
    const tickets = await this.supabase.getHistorialTickets(userId);
    const cartelera = await this.supabase.getPeliculas();

    // Filtramos solo los activos Y que NO hayan pasado de tiempo (ni estén a menos de 1 hora)
    this.ticketsActivos = tickets.filter(t => {
      if (t.estado === 'cancelado') return false;
      
      // Reutilizamos nuestra propia lógica de cálculo de fecha para ver si ya pasó
      try {
        const fechaPeli = this.obtenerFechaDesdeString(t.fecha_funcion, t.horario);
        if (!fechaPeli) return false;
        
        const ahora = new Date();
        const difHoras = (fechaPeli.getTime() - ahora.getTime()) / (1000 * 60 * 60);
        
        // Si la peli ya empezó (dif < 0) o falta menos de 1 hora, la ocultamos de la pestaña cancelar
        return difHoras >= 1; 
      } catch (e) {
        return false;
      }
    });

    this.historialCompleto = tickets.map(ticket => {
      const peliEncontrada = cartelera.find((p: any) => p.titulo === ticket.pelicula);
      return {
        ...ticket,
        poster: peliEncontrada ? peliEncontrada.imagen : 'assets/no-poster.png',
        calificacionEstrellas: '★★★★☆'
      };
    });

    this.calcularPaginacion();
  }

  // Extrae el objeto Date real desde el texto "MIÉRCOLES, 30 SEPT" y "18:30"
  obtenerFechaDesdeString(fechaTexto: string, horarioTexto: string): Date | null {
    if (!fechaTexto || !horarioTexto) return null;
    try {
      const partesFecha = fechaTexto.split(', ');
      if (partesFecha.length !== 2) return null;
      const diaMes = partesFecha[1].split(' ');
      const dia = parseInt(diaMes[0], 10);
      const mesTexto = diaMes[1].toUpperCase();

      const meses: { [key: string]: number } = {
        'ENE': 0, 'FEB': 1, 'MAR': 2, 'ABR': 3, 'MAY': 4, 'JUN': 5,
        'JUL': 6, 'AGO': 7, 'SEPT': 8, 'OCT': 9, 'NOV': 10, 'DIC': 11
      };
      const mes = meses[mesTexto] !== undefined ? meses[mesTexto] : new Date().getMonth();

      const partesHora = horarioTexto.split(':');
      const horas = parseInt(partesHora[0], 10);
      const minutos = parseInt(partesHora[1], 10);

      return new Date(new Date().getFullYear(), mes, dia, horas, minutos);
    } catch (e) {
      return null;
    }
  }

  puedeCancelar(fechaTexto: string, horarioTexto: string): boolean {
    const fechaPelicula = this.obtenerFechaDesdeString(fechaTexto, horarioTexto);
    if (!fechaPelicula) return false;

    const ahora = new Date();
    const horasDiferencia = (fechaPelicula.getTime() - ahora.getTime()) / (1000 * 60 * 60);

    return horasDiferencia >= 2;
  }

  async cancelarEntrada(ticket: any) {
    if (!confirm(`¿Estás seguro de cancelar la entrada de ${ticket.pelicula}? Recibirás $${ticket.total} en crédito.`)) {
      return;
    }

    this.ticketsActivos = this.ticketsActivos.filter(t => t.id !== ticket.id);

    try {
      await this.supabase.cancelarTicketYDevolverCredito(ticket.id, this.usuarioId, ticket.total);
      alert('¡Entrada cancelada! El crédito ya está disponible en tu cuenta.');
      this.cargarDatosUsuario();
    } catch (error: any) {
      console.error('Error al cancelar en Supabase:', error);
      alert('Hubo un error al cancelar la entrada. Mirá la consola para más detalles.');
      this.cargarDatosUsuario();
    }
  } 

  calcularPaginacion() {
    this.totalPaginas = Math.ceil(this.historialCompleto.length / this.itemsPorPagina) || 1;
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    this.peliculasPaginadas = this.historialCompleto.slice(inicio, fin);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.calcularPaginacion();
    }
  }

  toggleSeccion(seccion: string) {
    this.seccionAbierta = this.seccionAbierta === seccion ? '' : seccion;
  }
}