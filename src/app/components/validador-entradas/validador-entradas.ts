import { Component, inject, signal, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { ZXingScannerModule } from '@zxing/ngx-scanner'; 

@Component({
  selector: 'app-validador-entradas',
  standalone: true,
  imports: [CommonModule, FormsModule, ZXingScannerModule],
  templateUrl: './validador-entradas.html',
  styleUrl: './validador-entradas.css'
})
export class ValidadorEntradasComponent implements AfterViewInit {
  supabase = inject(SupabaseService);

  codigoInput = signal<string>('');
  procesando = signal<boolean>(false);
  camaraActiva = signal<boolean>(false);
  errorCamara = signal<string | null>(null);
  tienePermiso = signal<boolean>(false);

  camarasDisponibles: MediaDeviceInfo[] = [];
  dispositivoActual: MediaDeviceInfo | undefined;

  estadoValidacion = signal<'exito' | 'error' | null>(null);
  mensajeValidacion = signal<string>('');
  ticketValidado = signal<any>(null);

  @ViewChild('inputCodigo') inputElemento!: ElementRef;

  ngAfterViewInit() {
    this.enfocarInput();
  }

  enfocarInput() {
    if (this.inputElemento && !this.camaraActiva()) {
      this.inputElemento.nativeElement.focus();
    }
  }

  manejarEscaneo(codigoCapturado: string) {
    if (codigoCapturado) {
      this.camaraActiva.set(false); // Apagamos la cámara
      this.codigoInput.set(codigoCapturado); // Escribimos el código en el input
      this.procesarCodigo(); // Lo mandamos a validar automáticamente
    }
  }

  async procesarCodigo() {
    const codigo = this.codigoInput().trim();
    if (!codigo) return;

    this.procesando.set(true);
    this.estadoValidacion.set(null);
    this.ticketValidado.set(null);

    const resultado = await this.supabase.validarTicket(codigo);

    if (resultado.exito) {
      this.estadoValidacion.set('exito');
      this.ticketValidado.set(resultado.ticket);
    } else {
      this.estadoValidacion.set('error');
    }
    
    this.mensajeValidacion.set(resultado.mensaje);
    
    this.codigoInput.set('');
    this.procesando.set(false);
    this.enfocarInput();
  }

  
 manejarPermisos(tienePermiso: boolean) {
    this.tienePermiso.set(tienePermiso);
    if (!tienePermiso) {
      this.errorCamara.set('Permiso denegado. Habilitá la cámara en el navegador.');
    }
  }

  manejarCamarasEncontradas(dispositivos: MediaDeviceInfo[]) {
    this.camarasDisponibles = dispositivos;
    if (dispositivos && dispositivos.length > 0) {
      this.errorCamara.set(null);
      this.dispositivoActual = dispositivos[0];
    } else {
      this.errorCamara.set('No se encontraron cámaras físicas.');
    }
  }

  cambiarCamara(event: any) {
    const deviceId = event.target.value;
    const camaraSeleccionada = this.camarasDisponibles.find(c => c.deviceId === deviceId);
    if (camaraSeleccionada) {
      this.dispositivoActual = camaraSeleccionada;
    }
  }

  manejarErrorCamara(mensaje: string) {
    this.errorCamara.set(mensaje);
  }

  toggleCamara() {
    this.camaraActiva.update(activa => !activa);
    if (!this.camaraActiva()) {
      this.errorCamara.set(null);
    }
  }

  manejarErrorEscaneo(error: any) {
    console.warn('Error detectado por el escáner:', error);
    
    if (error && error.name === 'NotReadableError') {
      this.errorCamara.set('La cámara está ocupada por otra app o bloqueada por tu PC.');
    } else if (error && error.name === 'NotAllowedError') {
      this.errorCamara.set('Permiso denegado por el navegador.');
    }
  }
}