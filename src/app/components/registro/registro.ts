import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; 
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotonVolverComponent],
  templateUrl: './registro.html',
  styleUrl: './registro.css'
})

export class RegistroComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private supabase = inject(SupabaseService); 

  registroForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    nombre: ['', Validators.required],
    apellido: ['', Validators.required],
    fechaNacimiento: ['', Validators.required],
    tipoSangre: ['', Validators.required],
    colorOjos: ['', Validators.required],
    diasVacaciones: ['', [Validators.required, Validators.min(0)]]
  });

  cargando = false;
  mensajeError = '';

  async onSubmit() {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      return;
    }

    this.cargando = true;
    this.mensajeError = '';
    
    const formValores = this.registroForm.value;

    try {
      // Usamos el servicio que ya contiene toda la lógica de Auth y Base de Datos
      await this.supabase.registrarUsuario(
        formValores.email, 
        formValores.password, 
        formValores
      );

      console.log('Usuario registrado correctamente:', formValores);
      this.router.navigate(['/login']);
      
    } catch (error: any) {
      this.mensajeError = 'Ocurrió un error al registrar el usuario. ' + error.message;
    } finally {
      this.cargando = false;
    }
  }

  volverAlLogin() {
    this.router.navigate(['/login']);
  }
}