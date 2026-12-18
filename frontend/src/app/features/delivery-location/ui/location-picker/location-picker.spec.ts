import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { LocationMap } from '../location-map/location-map';
import { LocationPicker } from './location-picker';

const POINT = { lat: -17.3935, lng: -66.157 };

describe('LocationPicker', () => {
  const writeText = vi.fn<(value: string) => Promise<void>>();

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    writeText.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    const fixture = TestBed.createComponent(LocationPicker);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const map = fixture.debugElement.query(By.directive(LocationMap)).injector.get(LocationMap);
    const field = root.querySelector('input')!;
    const copy = root.querySelector<HTMLButtonElement>('.copy')!;
    const clear = root.querySelector<HTMLButtonElement>('.clear')!;
    const status = root.querySelector('[role="status"]')!;
    return { fixture, map, field, copy, clear, status };
  }

  it('copia solo el enlace del punto y al limpiar deja intacto el portapapeles', async () => {
    const { fixture, map, field, copy, clear, status } = await render();
    expect(copy.disabled).toBe(true);
    expect(field.value).toBe('');
    map.pointPicked.emit(POINT);
    await fixture.whenStable();
    expect(field.value).toBe(
      'https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000',
    );
    expect(field.readOnly).toBe(true);
    copy.click();
    await fixture.whenStable();
    expect(writeText).toHaveBeenCalledWith(field.value);
    expect(status.textContent).toContain('Link copiado');
    map.pointPicked.emit({ lat: 2, lng: 3 });
    await fixture.whenStable();
    expect(status.textContent).not.toContain('Link copiado');
    clear.click();
    await fixture.whenStable();
    expect(field.value).toBe('');
    expect(map.point()).toBeNull();
    expect(copy.disabled).toBe(true);
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('si el navegador bloquea el portapapeles selecciona el enlace para copiarlo a mano', async () => {
    writeText.mockRejectedValue(new Error('Permiso denegado'));
    const { fixture, map, field, copy, status } = await render();
    map.pointPicked.emit(POINT);
    await fixture.whenStable();
    copy.click();
    await fixture.whenStable();
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(field.value.length);
    expect(status.textContent).toContain('Ctrl+C');
    expect(status.textContent).not.toContain('Link copiado');
  });

  it('una copia lenta nunca muestra el aviso de éxito en el siguiente punto', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    writeText.mockReturnValue(pending);
    const { fixture, map, copy, status } = await render();
    map.pointPicked.emit(POINT);
    await fixture.whenStable();
    copy.click();
    map.pointPicked.emit({ lat: 2, lng: 3 });
    finish();
    await fixture.whenStable();
    expect(copy.disabled).toBe(false);
    expect(status.textContent).not.toContain('Link copiado');
  });
});
