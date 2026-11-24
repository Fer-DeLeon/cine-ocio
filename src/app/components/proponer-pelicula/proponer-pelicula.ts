import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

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

  propuestaForm: FormGroup = this.fb.group({
    titulo: ['', Validators.required],
    descripcion: ['', Validators.required],
    explicacion: ['', Validators.required]
  });

  yaTienePropuesta = false;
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

    if (this.supabase.usuarioActual) {
      this.yaTienePropuesta = await this.supabase.verificarPropuestaPendiente(this.supabase.usuarioActual.id); //tiene propuesta?
    }

    this.cargando = false;
    this.cdr.detectChanges();
  }

  async onSubmit() {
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
}
