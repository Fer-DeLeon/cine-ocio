import { entrarComoInvitado } from '../../../services/acceso';
import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; 

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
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

  accesosRapidos = [
    { etiqueta: 'Admin Demo',    email: 'admindemo@gmail.com',    password: '123456789' },
    { etiqueta: 'Empleado', email: 'nico@gmail.com', password: 'A123456' },
    { etiqueta: 'Cliente',  email: 'thomas@gmail.com',  password: '123456' }
  ];

  ingresoRapido(acceso: { email: string, password: string }) {
    if (this.cargando) return;
    this.loginForm.setValue({ email: acceso.email, password: acceso.password });
    this.onSubmit();
  }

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
        this.router.navigate(['/home']);
        this.supabase.solicitarSuscripcionPush(respuesta.user.id);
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

  async seguirComoInvitado() {
    await entrarComoInvitado(this.supabase);   // cierra la sesión que haya dejado abierta otra persona
    this.router.navigate(['/home']);
  }

  irARegistro() {
    this.router.navigate(['/registro']); 
  }
}