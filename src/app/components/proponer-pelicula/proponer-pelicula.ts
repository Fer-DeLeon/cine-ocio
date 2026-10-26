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
  styles: [`
    .form-container { background: #1a1a1a; padding: 30px; border-radius: 8px; max-width: 600px; margin: 0 auto; border: 1px solid #333; }
    .input-estilo { width: 100%; padding: 12px; margin-bottom: 15px; background: #333; border: 1px solid #555; color: white; border-radius: 4px; }
    textarea.input-estilo { resize: vertical; min-height: 100px; }
    .btn-principal { background: var(--ochre-light, #d8af0c); color: black; padding: 15px; border: none; font-weight: bold; width: 100%; cursor: pointer; text-transform: uppercase; }
    .btn-principal:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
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

    // Capa de seguridad: Si la página se recargó y no está el usuario en memoria, lo buscamos
    if (!this.supabase.usuarioActual) {
      const sesion = await this.supabase.obtenerSesion();
      if (sesion) {
        await this.supabase.getPerfilUsuario(sesion.user.id);
      }
    }

    // Ahora sí verificamos en la base de datos
    if (this.supabase.usuarioActual) {
      this.yaTienePropuesta = await this.supabase.verificarPropuestaPendiente(this.supabase.usuarioActual.id);
    }

    this.cargando = false;
    this.cdr.detectChanges(); // Le avisamos a Angular que ya terminó y debe mostrar el formulario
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