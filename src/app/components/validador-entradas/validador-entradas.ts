import { Component, inject, signal, ViewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BrowserQRCodeReader, IScannerControls } from '@zxing/browser';
import { SupabaseService } from '../../../services/supabase';

@Component({
  selector: 'app-validador-entradas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './validador-entradas.html',
  styleUrl: './validador-entradas.css'
})
export class ValidadorEntradasComponent implements AfterViewInit, OnDestroy {
  supabase = inject(SupabaseService);

  codigoInput = signal<string>('');
  procesando = signal<boolean>(false);
  camaraActiva = signal<boolean>(false);
  errorCamara = signal<string | null>(null);

  camarasDisponibles = signal<MediaDeviceInfo[]>([]);
  deviceIdActual: string | undefined;

  estadoValidacion = signal<'exito' | 'error' | null>(null);
  mensajeValidacion = signal<string>('');
  ticketValidado = signal<any>(null);

  @ViewChild('inputCodigo') inputElemento!: ElementRef;
  @ViewChild('video') videoElemento!: ElementRef<HTMLVideoElement>;

  private reader = new BrowserQRCodeReader();
  private controls?: IScannerControls;
  private iniciando = false; // evita llamadas dobles

  ngAfterViewInit() {
    this.enfocarInput();
  }

  ngOnDestroy() {
    this.detenerCamara();
  }

  enfocarInput() {
    if (this.inputElemento && !this.camaraActiva()) {
      this.inputElemento.nativeElement.focus();
    }
  }

  async toggleCamara() {
    if (this.camaraActiva()) {
      this.detenerCamara();
    } else {
      await this.iniciarCamara();
    }
  }

  async iniciarCamara(deviceId?: string) {
    if (this.iniciando) return;
    this.iniciando = true;
    this.errorCamara.set(null);

    // Liberamos cualquier stream previo antes de pedir otro
    this.controls?.stop();
    this.controls = undefined;
    this.camaraActiva.set(true);

    try {
      const callback = (result: any) => {
        if (result) {
          this.detenerCamara();
          this.codigoInput.set(result.getText());
          this.procesarCodigo();
        }
      };

      const video = this.videoElemento.nativeElement;

      if (deviceId) {
        this.controls = await this.reader.decodeFromVideoDevice(deviceId, video, callback);
      } else {
        // Cámara trasera por defecto
        this.controls = await this.reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          video,
          callback
        );
      }

      const camaras = await BrowserQRCodeReader.listVideoInputDevices();
      this.camarasDisponibles.set(camaras);
    } catch (error: any) {
      this.camaraActiva.set(false);
      this.manejarErrorCamara(error);
    } finally {
      this.iniciando = false;
    }
  }

  detenerCamara() {
    this.controls?.stop();
    this.controls = undefined;
    this.camaraActiva.set(false);
    this.enfocarInput();
  }

  async cambiarCamara(event: Event) {
    const deviceId = (event.target as HTMLSelectElement).value;
    this.deviceIdActual = deviceId;
    await this.iniciarCamara(deviceId);
  }

  private manejarErrorCamara(error: any) {
    console.warn('Error de cámara:', error);
    switch (error?.name) {
      case 'NotAllowedError':
        this.errorCamara.set('Permiso denegado. Habilitá la cámara en el navegador.');
        break;
      case 'NotFoundError':
        this.errorCamara.set('No se encontró ninguna cámara.');
        break;
      case 'NotReadableError':
        this.errorCamara.set('La cámara no se pudo abrir (ocupada o bloqueada por el sistema).');
        break;
      default:
        this.errorCamara.set('No se pudo iniciar la cámara: ' + (error?.message ?? 'error desconocido'));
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

  reiniciarValidador() {
    this.estadoValidacion.set(null);
    this.ticketValidado.set(null);
    this.mensajeValidacion.set('');
    this.codigoInput.set('');
    this.enfocarInput(); 
  }
}