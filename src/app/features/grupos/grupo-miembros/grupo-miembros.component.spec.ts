import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GrupoMiembrosComponent } from './grupo-miembros.component';

describe('GrupoMiembrosComponent', () => {
  let component: GrupoMiembrosComponent;
  let fixture: ComponentFixture<GrupoMiembrosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GrupoMiembrosComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GrupoMiembrosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
