import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AlertaService {
  visible = signal<boolean>(false);
  mensaje = signal<string>('');
  tipo = signal<'exito' | 'error' | 'info' | 'confirmacion'>('info');
  
  // Guardamos la respuesta de la promesa para los confirm()
  private resolucionPromesa: ((value: boolean) => void) | null = null;

  // Reemplaza al alert()
  mostrar(mensaje: string, tipo: 'exito' | 'error' | 'info' = 'exito') {
    this.mensaje.set(mensaje);
    this.tipo.set(tipo);
    this.visible.set(true);
  }

  // Reemplaza al confirm()
  confirmar(mensaje: string): Promise<boolean> {
    this.mensaje.set(mensaje);
    this.tipo.set('confirmacion');
    this.visible.set(true);
    
    return new Promise((resolve) => {
      this.resolucionPromesa = resolve;
    });
  }

  // Se llama desde el HTML del modal al hacer clic en los botones
  responder(respuesta: boolean) {
    if (this.resolucionPromesa) {
      this.resolucionPromesa(respuesta);
      this.resolucionPromesa = null;
    }
    this.visible.set(false);
  }
}