import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { Router } from '@angular/router';

@Component({
  selector: 'app-proponer-pelicula',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotonVolverComponent],
  templateUrl: './proponer-pelicula.html',
  styleUrl: './proponer-pelicula.css'
})

export class ProponerPeliculaComponent implements OnInit {
  fb = inject(FormBuilder);
  supabase = inject(SupabaseService);
  alerta = inject(AlertaService);
  cdr = inject(ChangeDetectorRef);
  router = inject(Router);

  propuestaForm: FormGroup = this.fb.group({
    titulo: ['', Validators.required],
    descripcion: ['', Validators.required],
    explicacion: ['', Validators.required]
  });

  yaTienePropuesta = false;
  esAnonimo = false;   // el cliente anónimo no puede proponer
  cargando = true;

  async ngOnInit() {
    await this.verificarPropuestas();
  }

  async verificarPropuestas() {
    this.cargando = true;
    if (!this.supabase.usuarioActual) {
      const sesion = await this.supabase.obtenerSesion();
      if (sesion) {
        await this.supabase.getPerfilUsuario(sesion.user.id);
      }
    }

    this.esAnonimo = !this.supabase.usuarioActual;

    if (this.supabase.usuarioActual) {
      this.yaTienePropuesta = await this.supabase.verificarPropuestaPendiente(this.supabase.usuarioActual.id); //tiene propuesta?
    }

    this.cargando = false;
    this.cdr.detectChanges();
  }

  async onSubmit() {
    if (!this.supabase.usuarioActual) {
      this.esAnonimo = true;
      this.alerta.mostrar('Tenés que iniciar sesión para proponer una película.', 'info');
      return;
    }
    if (this.propuestaForm.invalid) {
      this.alerta.mostrar('Por favor, completá todos los campos.', 'info');
      return;
    }

    try {
      const datos = {
        usuario_id: this.supabase.usuarioActual.id,
        titulo: this.propuestaForm.value.titulo,
        descripcion: this.propuestaForm.value.descripcion,
        explicacion: this.propuestaForm.value.explicacion,
        estado: 'pendiente'
      };

      await this.supabase.enviarPropuesta(datos);
      this.alerta.mostrar('Propuesta enviada. Muchas gracias por darnos tu opinión.', 'exito');
      this.yaTienePropuesta = true;
      this.cdr.detectChanges();
    } catch (error) {
      this.alerta.mostrar('Ocurrió un error al enviar la propuesta.', 'error');
    }
  }

  irALogin() {
    this.router.navigate(['/login']);
  }

  irARegistro() {
    this.router.navigate(['/registro']);
  }
}
