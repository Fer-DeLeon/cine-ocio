import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule, DatePipe } from '@angular/common';
import { SupabaseService } from '../../../services/supabase'; 
import { FormsModule } from '@angular/forms'; //
import { AlertaService } from '../../../services/alerta.service';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css',
  providers: [DatePipe] 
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
  
  historialPuntosCompleto: any[] = [];
  historialPuntosPaginado: any[] = [];
  paginaActualPuntos = 1;
  totalPaginasPuntos = 1;

  ticketResenaSeleccionado: string | null = null;
  estrellasResena: number = 5;
  comentarioResena: string = '';  

  ticketsActivos: any[] = []; 
  paginaActual = 1;
  itemsPorPagina = 3; 
  totalPaginas = 1;

  usuarioId: string = '';

  miListaEspera: any[] = [];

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
        await this.cargarHistorialPuntos(this.usuarioId);
        
        const listaCruda = await this.supabase.getListaEsperaUsuario(this.usuarioId);
        const cartelera = await this.supabase.getPeliculas();

        this.miListaEspera = listaCruda.map(item => {
          const peliEncontrada = cartelera.find((p: any) => p.titulo === item.pelicula);
          return {
            ...item,
            poster: peliEncontrada ? peliEncontrada.imagen : 'assets/no-poster.png'
          };
        });
        
        this.cdr.detectChanges(); 
      }
    }
  }
  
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

  async cargarHistorialPeliculas(userId: string) {
    const tickets = (await this.supabase.getHistorialTickets(userId)).filter((t: any) => !this.supabase.esSoloCandy(t));
    const cartelera = await this.supabase.getPeliculas();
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
      const suResena = misResenas.find((r: any) => r.pelicula === ticket.pelicula);
      let estrellasTexto = 'Sin calificar';
      let yaCalificada = false;

      if (suResena) {
        yaCalificada = true;
        estrellasTexto = '★'.repeat(suResena.estrellas) + '☆'.repeat(5 - suResena.estrellas);
      }

      return {
        ...ticket,
        poster: peliEncontrada ? peliEncontrada.imagen : 'assets/no-poster.png',
        calificacionEstrellas: estrellasTexto,
        yaCalificada: yaCalificada 
      };
    });

    this.calcularPaginacion();
  }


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
    const creditoADevolver = (Number(ticket.total) || 0) + (Number(ticket.credito_usado) || 0);
    const puntosADevolver = Number(ticket.puntos_usados) || 0;
    const puntosARestar = Number(ticket.total) || 0;
    let mensaje = `¿Estás seguro de cancelar la entrada de ${ticket.pelicula}? Recibirás $${creditoADevolver} en crédito`;
    if (puntosADevolver > 0) mensaje += `, se te devolverán ${puntosADevolver} puntos canjeados`;
    if (puntosARestar > 0) mensaje += ` y se descontarán los ${puntosARestar} puntos que ganaste con esta compra`;
    const estaSeguro = await this.alerta.confirmar(mensaje + '.');
    
    if (!estaSeguro) {
      return; 
    }

    this.ticketsActivos = this.ticketsActivos.filter(t => t.id !== ticket.id);

    try {
      await this.supabase.cancelarTicketYDevolverCredito(ticket.id, this.usuarioId);
      this.alerta.mostrar('¡Entrada cancelada! El crédito ya está disponible en tu cuenta.', 'exito');
      this.cargarDatosUsuario();
    } catch (error: any) {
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

  yaPaso(fechaTexto: string, horarioTexto: string): boolean {
    const fechaPelicula = this.obtenerFechaDesdeString(fechaTexto, horarioTexto);
    if (!fechaPelicula) return false;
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