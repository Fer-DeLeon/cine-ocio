import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; 
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotonVolverComponent],
  templateUrl: './login.html',
  styleUrl: './login.css'
})

export class LoginComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private supabase = inject(SupabaseService); 
  private cdr = inject(ChangeDetectorRef); 

  loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  cargando = false;
  mostrarModalError = false;

  async onSubmit() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.cargando = true;
    
    const { email, password } = this.loginForm.value;

    try {
      const respuesta = await this.supabase.iniciarSesion(email, password);
      if (!respuesta || !respuesta.user) {
        this.mostrarModalError = true;
      } else {
        this.router.navigate(['/']);
      }
      
    } catch (error: any) {
      this.mostrarModalError = true;
      
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }
  
  cerrarModalError() {
    this.mostrarModalError = false; 
    this.loginForm.reset(); 
  }

  irARegistro() {
    this.router.navigate(['/registro']); 
  }
}