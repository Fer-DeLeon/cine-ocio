import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet, RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase'; 
import { CommonModule, Location } from '@angular/common';
import { ModalAlertaComponent } from './components/modal-alerta/modal-alerta';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule, CommonModule, ModalAlertaComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})

export class App implements OnInit {
  http = inject(HttpClient);
  supabase = inject(SupabaseService); // Inyectamos Supabase
  location = inject(Location);
  router = inject(Router);
  cdr = inject(ChangeDetectorRef);

  // Variables para la vista
  precioCombo = this.supabase.precioComboDestacado; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e';

  // Variables para el control de sesión
  sesionActiva = false;
  nombreUsuario = '';
  menuAbierto = false; // Controla si se despliega el menú
  
  // DEJAMOS SOLAMENTE ESTA DECLARACIÓN:
  estrenoProximo = { titulo: 'Buscando...', imagen: '', peliculaCompleta: null as any };

  volverAtras() {
    this.location.back();
  }

  ngOnInit() {
    this.cargarProximoEstreno();
    this.verificarEstadoSesion();
    this.supabase.cargarConfiguraciones();

    // Escuchamos en tiempo real si el usuario se loguea
    this.supabase.onAuthChanges((event, session) => {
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
        // Buscamos el nombre en la base de datos
        const perfil = await this.supabase.getPerfilUsuario(session.user.id);
        this.nombreUsuario = perfil ? perfil.nombre : 'USUARIO';
      } else {
        // Si no hay sesión, reiniciamos las variables
        this.sesionActiva = false;
        this.nombreUsuario = '';
        this.menuAbierto = false;
      }
    } catch (error) {
      console.error('Error al verificar sesión', error);
    }
  }

  // Abre y cierra el menú desplegable
  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  async cerrarSesion() {
    await this.supabase.cerrarSesion();
    this.menuAbierto = false;
    // Al hacer cerrarSesion, se dispara 'SIGNED_OUT' y verificarEstadoSesion oculta el botón solo
  }

  async cargarProximoEstreno() {
    const peliPreventa = await this.supabase.getPeliculaEnPreventaLocal();
    
    if (peliPreventa) {
      this.estrenoProximo = {
        titulo: peliPreventa.titulo,
        imagen: peliPreventa.imagen,
        peliculaCompleta: peliPreventa
      };
    } else {
      this.estrenoProximo = { 
        titulo: 'Próximamente', 
        imagen: 'assets/no-poster.png', 
        peliculaCompleta: null 
      };
    }
    this.cdr.detectChanges();
  }

  // NUEVA FUNCIÓN: Al hacer clic en el botón de la barra lateral
  // NUEVA FUNCIÓN: Al hacer clic en el botón de la barra lateral
  comprarPreventa() {
    if (this.estrenoProximo.peliculaCompleta) {
      // Navegamos directamente al detalle de esta película usando su ID real
      this.router.navigate(['/peliculas/:id', this.estrenoProximo.peliculaCompleta.id]); 
    }
  }

  get miRol() {
    return this.supabase.rolDelUsuario;
  }
}