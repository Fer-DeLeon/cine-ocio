import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet, RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase'; 
import { CommonModule, Location } from '@angular/common';
import { ModalAlertaComponent } from './components/modal-alerta/modal-alerta';
import { SpinnerComponent } from './components/gif-carga/spinner';
import { salirDeModoInvitado } from '../services/acceso';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule, CommonModule, ModalAlertaComponent, SpinnerComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App implements OnInit {
  http = inject(HttpClient);
  supabase = inject(SupabaseService);
  location = inject(Location);
  router = inject(Router);
  cdr = inject(ChangeDetectorRef);

  precioCombo = this.supabase.precioComboDestacado; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e';

  estrenoProximo = { titulo: 'Buscando...', imagen: '', peliculaCompleta: null as any };
  fechaEstrenoVisual = '';
  estrenoLejano1: any = null;
  fechaEstrenoLejanoVisual = '';

  sesionActiva = false;
  nombreUsuario = '';
  menuAbierto = false;

  volverAtras() {
    this.location.back();
  }

  ngOnInit() {
    this.cargarEstrenosLejanos();
    this.cargarProximoEstreno();
    this.verificarEstadoSesion();
    this.supabase.cargarConfiguraciones();


    this.supabase.onAuthChanges((event, session) => {  //queda escuchando a ver si hay session.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        this.verificarEstadoSesion();
      }
    });
  }

  async verificarEstadoSesion() {
    try {
      const session = await this.supabase.obtenerSesion();
      if (session) {
        this.sesionActiva = true;

        const perfil = await this.supabase.getPerfilUsuario(session.user.id);
        this.nombreUsuario = perfil ? perfil.nombre : 'USUARIO';
      } else {
        this.sesionActiva = false;
        this.nombreUsuario = '';
        this.menuAbierto = false;
      }
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al verificar sesión', error);
    }
  }

  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  async cerrarSesion() {
    await this.supabase.cerrarSesion();
    salirDeModoInvitado();   // al salir, tiene que volver a elegir cómo entrar
    this.menuAbierto = false;
    this.router.navigate(['/login']);
  }

  async cargarProximoEstreno() {
    const peliPreventa = await this.supabase.getPeliculaEnPreventaLocal();
    if (peliPreventa) {
      this.estrenoProximo = { titulo: peliPreventa.titulo, imagen: peliPreventa.imagen, peliculaCompleta: peliPreventa };
      if (peliPreventa.fecha_estreno) {
        const fecha = new Date(peliPreventa.fecha_estreno + 'T00:00:00');
        this.fechaEstrenoVisual = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(fecha);
      }
    } else {
      this.estrenoProximo = { titulo: 'Próximamente', imagen: 'assets/no-poster.png', peliculaCompleta: null };
    }
    this.cdr.detectChanges();
  }

  async cargarEstrenosLejanos() {
    const peliculas = await this.supabase.getPeliculas();
    if (!peliculas) return;

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const estrenosFuturos = peliculas.filter((p: any) => {
      if (!p.fecha_estreno) return false;
      const fechaEstreno = new Date(p.fecha_estreno + 'T00:00:00');
      const diasFaltantes = (fechaEstreno.getTime() - hoy.getTime()) / (1000 * 3600 * 24);
      return diasFaltantes > 7; // Más de 7 días
    });

    estrenosFuturos.sort((a: any, b: any) => new Date(a.fecha_estreno).getTime() - new Date(b.fecha_estreno).getTime());

    if (estrenosFuturos.length > 0) {
      this.estrenoLejano1 = estrenosFuturos[0];
      
      // Formateamos la fecha en español igual que en el otro banner
      const fecha = new Date(this.estrenoLejano1.fecha_estreno + 'T00:00:00');
      this.fechaEstrenoLejanoVisual = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(fecha);
    }
    
    this.cdr.detectChanges();
  }

  get miRol() {
    return this.supabase.rolDelUsuario;
  }
}