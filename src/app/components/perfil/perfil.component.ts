import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule, DatePipe } from '@angular/common'; // Agregamos DatePipe para las fechas
import { SupabaseService } from '../../../services/supabase'; 
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { FormsModule } from '@angular/forms'; //
import { AlertaService } from '../../../services/alerta.service';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent, FormsModule],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css',
  providers: [DatePipe] // Lo declaramos acá para usarlo en el HTML
})
export class PerfilComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef); 
  datePipe = inject(DatePipe);
  alerta = inject(AlertaService);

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

  // Variables para las Reseñas
  ticketResenaSeleccionado: string | null = null;
  estrellasResena: number = 5;
  comentarioResena: string = '';  

  ticketsActivos: any[] = []; 
  paginaActual = 1;
  itemsPorPagina = 3; // Sirve para ambas paginaciones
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
    
    // NUEVO: Traemos las reseñas que ya hizo este usuario
    const misResenas = await this.supabase.getResenasPorUsuario(userId);

    this.ticketsActivos = tickets.filter(t => {
      if (t.estado === 'cancelado') return false;
      try {
        const fechaPeli = this.obtenerFechaDesdeString(t.fecha_funcion, t.horario);
        if (!fechaPeli) return false;
        const ahora = new Date();
        const difHoras = (fechaPeli.getTime() - ahora.getTime()) / (1000 * 60 * 60);
        return difHoras >= 1; 
      } catch (e) {
        return false;
      }
    });

    this.historialCompleto = tickets.map(ticket => {
      const peliEncontrada = cartelera.find((p: any) => p.titulo === ticket.pelicula);
      
      // NUEVO: Buscamos si el usuario ya reseñó ESTA película específica
      const suResena = misResenas.find((r: any) => r.pelicula === ticket.pelicula);
      
      let estrellasTexto = 'Sin calificar';
      let yaCalificada = false;

      // Si encontró la reseña, dibujamos las estrellas dinámicamente
      if (suResena) {
        yaCalificada = true;
        // Repite la estrella pintada (★) según su nota, y rellena con vacías (☆) hasta llegar a 5
        estrellasTexto = '★'.repeat(suResena.estrellas) + '☆'.repeat(5 - suResena.estrellas);
      }

      return {
        ...ticket,
        poster: peliEncontrada ? peliEncontrada.imagen : 'assets/no-poster.png',
        calificacionEstrellas: estrellasTexto,
        yaCalificada: yaCalificada // Flag para saber si mostramos o no el botón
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
    // 1. Reemplazamos el confirm() nativo por nuestra alerta asíncrona
    const estaSeguro = await this.alerta.confirmar(`¿Estás seguro de cancelar la entrada de ${ticket.pelicula}? Recibirás $${ticket.total} en crédito.`);
    
    // Si tocó "Cancelar" en el modal, salimos de la función
    if (!estaSeguro) {
      return; 
    }

    // 2. Si tocó "Confirmar", sigue el flujo normal
    this.ticketsActivos = this.ticketsActivos.filter(t => t.id !== ticket.id);

    try {
      await this.supabase.cancelarTicketYDevolverCredito(ticket.id, this.usuarioId, ticket.total);
      
      this.alerta.mostrar('¡Entrada cancelada! El crédito ya está disponible en tu cuenta.', 'exito');
      
      this.cargarDatosUsuario();
    } catch (error: any) {
      console.error('Error al cancelar en Supabase:', error);
      
      this.alerta.mostrar('Hubo un error al cancelar la entrada. Mirá la consola para más detalles.', 'error');
      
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

// Verifica si la película ya pasó (para habilitar la reseña)
  yaPaso(fechaTexto: string, horarioTexto: string): boolean {
    const fechaPelicula = this.obtenerFechaDesdeString(fechaTexto, horarioTexto);
    if (!fechaPelicula) return false;
    
    // Le sumamos 2 horas aprox a la película para asumir que ya terminó
    fechaPelicula.setHours(fechaPelicula.getHours() + 2); 
    const ahora = new Date();
    
    return fechaPelicula.getTime() < ahora.getTime();
  }

  abrirResena(ticketId: string) {
    this.ticketResenaSeleccionado = this.ticketResenaSeleccionado === ticketId ? null : ticketId;
    this.estrellasResena = 5;
    this.comentarioResena = '';
  }

  async guardarResena(ticket: any) {
    if (this.comentarioResena.trim().length < 5) {
      this.alerta.mostrar('Por favor, dejá un comentario de al menos 5 letras.', 'error');
      return;
    }

    const perfil = await this.supabase.getPerfilUsuario(this.usuarioId);

    const nuevaResena = {
      usuario_id: this.usuarioId,
      usuario_nombre: (perfil?.nombre + ' ' + perfil?.apellido).trim() || 'Usuario Anónimo',
      pelicula: ticket.pelicula,
      estrellas: this.estrellasResena,
      comentario: this.comentarioResena
    };

    try {
      await this.supabase.insertarResena(nuevaResena);
      
      this.alerta.mostrar('¡Gracias por dejar tu reseña! Tu opinión ayuda a otros usuarios.', 'exito');
      
      this.ticketResenaSeleccionado = null; 
      await this.cargarHistorialPeliculas(this.usuarioId);
      this.cdr.detectChanges();
    } catch (error) {
      console.error(error);
      this.alerta.mostrar('Hubo un error al guardar tu reseña.', 'error');
    }
  }
}