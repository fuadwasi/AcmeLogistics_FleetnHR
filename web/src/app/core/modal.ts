import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-modal',
  template: `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" [attr.aria-label]="title" aria-modal="true">
        <header>
          <h2>{{ title }}</h2>
          <button type="button" class="ghost" (click)="closed.emit()" aria-label="Close dialog">
            Close
          </button>
        </header>
        <div class="modal-body">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class Modal {
  @Input() title = '';
  @Output() closed = new EventEmitter<void>();
}
