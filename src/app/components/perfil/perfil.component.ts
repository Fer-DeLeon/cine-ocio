import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase'; 
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css'
})
export class PerfilComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef); 

  puntosTotales: number = 0;
  creditoTotal: number = 0;
  fotoPerfilUrl: string = 'assets/default-avatar.png'; 
  seccionAbierta: string = '';

  historialCompleto: any[] = [];
  peliculasPaginadas: any[] = [];
  ticketsActivos: any[] = []; // Array para la pestaña de cancelaciones
  paginaActual = 1;
  itemsPorPagina = 2;
  totalPaginas = 1;

  // Guardamos el ID de sesión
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
        this.creditoTotal = perfil.credito || 0; // <-- AHORA ES REAL
        
        await this.cargarHistorialPeliculas(this.usuarioId);
        this.cdr.detectChanges(); 
      }
    }
  }

  async cargarHistorialPeliculas(userId: string) {
    const tickets = await this.supabase.getHistorialTickets(userId);
    const cartelera = await this.supabase.getPeliculas();

    // Filtramos solo los tickets activos para la sección de cancelación
    this.ticketsActivos = tickets.filter(t => t.estado !== 'cancelado');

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

  // --- LÓGICA DE CANCELACIÓN (REGLA DE 2 HORAS) ---

  puedeCancelar(fechaTexto: string, horarioTexto: string): boolean {
    if (!fechaTexto || !horarioTexto) return false;

    try {
      // 1. Extraemos el día y el mes del texto (ej: "MIÉRCOLES, 30 SEPT")
      const partesFecha = fechaTexto.split(', ');
      if (partesFecha.length !== 2) return false;
      const diaMes = partesFecha[1].split(' ');
      const dia = parseInt(diaMes[0], 10);
      const mesTexto = diaMes[1].toUpperCase();

      const meses: { [key: string]: number } = {
        'ENE': 0, 'FEB': 1, 'MAR': 2, 'ABR': 3, 'MAY': 4, 'JUN': 5,
        'JUL': 6, 'AGO': 7, 'SEPT': 8, 'OCT': 9, 'NOV': 10, 'DIC': 11
      };
      const mes = meses[mesTexto] !== undefined ? meses[mesTexto] : new Date().getMonth();

      // 2. Extraemos la hora y minutos (ej: "18:30")
      const partesHora = horarioTexto.split(':');
      const horas = parseInt(partesHora[0], 10);
      const minutos = parseInt(partesHora[1], 10);

      // 3. Armamos la fecha exacta de la película (asumiendo año actual)
      const fechaPelicula = new Date(new Date().getFullYear(), mes, dia, horas, minutos);
      const ahora = new Date();

      // 4. Calculamos diferencia en horas
      const diferenciaMilisegundos = fechaPelicula.getTime() - ahora.getTime();
      const horasDiferencia = diferenciaMilisegundos / (1000 * 60 * 60);

      // Devuelve true solo si faltan más de 2 horas (y no está en el pasado)
      return horasDiferencia >= 2;
    } catch (e) {
      return false; // Si falla el formato, bloqueamos la cancelación por seguridad
    }
  }

  async cancelarEntrada(ticket: any) {
    if (!confirm(`¿Estás seguro de cancelar la entrada de ${ticket.pelicula}? Recibirás $${ticket.total} en crédito.`)) {
      return;
    }

    // Ocultamos el ticket visualmente de INMEDIATO
    this.ticketsActivos = this.ticketsActivos.filter(t => t.id !== ticket.id);

    try {
      await this.supabase.cancelarTicketYDevolverCredito(ticket.id, this.usuarioId, ticket.total);
      alert('¡Entrada cancelada! El crédito ya está disponible en tu cuenta.');
      
      this.cargarDatosUsuario();
    } catch (error: any) {
      // AGREGAMOS ESTE CONSOLE.ERROR PARA VER EL PROBLEMA EXACTO
      console.error('Error al cancelar en Supabase:', error);
      
      alert('Hubo un error al cancelar la entrada. Mirá la consola para más detalles.');
      // Si falla, recargamos para que el ticket vuelva a aparecer
      this.cargarDatosUsuario();
    }
  } 

  // --- PAGINACIÓN ---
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