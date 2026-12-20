import { describe, expect, it } from 'vitest';
import { columnaDeOrden, filtroDeBusqueda } from './community-search';

describe('la búsqueda de la Comunidad', () => {
  it('sin nada que buscar no filtra', () => {
    expect(filtroDeBusqueda(null)).toBeNull();
    expect(filtroDeBusqueda('   ')).toBeNull();
    expect(filtroDeBusqueda('#')).toBeNull();
  });

  it('busca un trozo del título, del autor o de una etiqueta', () => {
    const filtro = filtroDeBusqueda('Arobruliz')!;
    expect(filtro).toContain('title.ilike.*Arobruliz*');
    expect(filtro).toContain('username.ilike.*Arobruliz*');
    expect(filtro).toContain('tags_text.ilike.*Arobruliz*');
  });

  it('da lo mismo que la app, y el # sobra', () => {
    // El mismo resultado que filtroDeBusqueda en social_service.dart.
    expect(filtroDeBusqueda('#mele')).toBe('title.ilike.*mele*,username.ilike.*mele*,tags_text.ilike.*mele*');
  });

  it('lo que rompería el filtro se quita', () => {
    expect(filtroDeBusqueda('a,b (c) "d" {e} f*')).toContain('title.ilike.*a b c d e f*');
  });

  it('el orden: recientes por fecha, los otros por su contador', () => {
    expect(columnaDeOrden('recientes')).toBeNull();
    expect(columnaDeOrden('valorados')).toBe('likes_count');
    expect(columnaDeOrden('descargados')).toBe('downloads_count');
  });
});
