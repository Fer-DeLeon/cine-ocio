import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; 

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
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
    nombre: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)]],
    apellido: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)]],
    diaNac: ['', [Validators.required, Validators.min(1), Validators.max(31)]],
    mesNac: ['', [Validators.required, Validators.min(1), Validators.max(12)]],
    anioNac: ['', [Validators.required, Validators.min(1900), Validators.max(new Date().getFullYear())]],
    tipoSangre: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\+\-]+$/)]],
    colorOjos: ['', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ]+$/)]],
    diasVacaciones: ['', [Validators.required, Validators.min(0), Validators.max(365)]]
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
    
    const formValores = { ...this.registroForm.value };
    const fechaArmada = `${formValores.anioNac}-${formValores.mesNac.toString().padStart(2, '0')}-${formValores.diaNac.toString().padStart(2, '0')}`;

    delete formValores.diaNac;
    delete formValores.mesNac;
    delete formValores.anioNac;
    formValores.fechaNacimiento = fechaArmada;

    try {
      await this.supabase.registrarUsuario(
        formValores.email, 
        formValores.password, 
        formValores
      );

      this.router.navigate(['/login']);
      
    } catch (error: any) {
      this.mensajeError = 'Ocurrió un error al registrar el usuario. ';
    } finally {
      this.cargando = false;
    }
  }

  volverAlLogin() {
    this.router.navigate(['/login']);
  }
}