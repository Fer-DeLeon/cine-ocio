import { Component, inject } from '@angular/core';
import { SpinnerService } from '../../../services/spinner.service';

@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    @if (spinnerService.cargando()) {
      <div class="spinner-overlay">
        <!-- Usando el enlace directo del GIF -->
        <img src="/Loading_icon.gif" alt="Cargando..."> 
      </div>
    }
  `,
  styles: [`
    .spinner-overlay {
      position: fixed;
      top: 0; left: 0; width: 100vw; height: 100vh;
      background-color: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 9999;
    }
    img {
      width: 220px;
    }
  `]
})
export class SpinnerComponent {
  spinnerService = inject(SpinnerService);
}