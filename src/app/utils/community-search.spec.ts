import { describe, expect, it } from 'vitest';
import { columnaDeOrden, filtroDeBusqueda } from './community-search';

describe('la búsqueda de la Comunidad', () => {
  it('sin nada que buscar no filtra', () => {
    expect(filtroDeBusqueda(null)).toBeNull();
    expect(filtroDeBusqueda('   ')).toBeNull();
    expect(filtroDeBusqueda('#')).toBeNull();
  });

  it('busca en el título, el autor y las etiquetas', () => {
    const filtro = filtroDeBusqueda('Arobruliz')!;
    expect(filtro).toContain('title.ilike.*Arobruliz*');
    expect(filtro).toContain('username.ilike.*Arobruliz*');
    expect(filtro).toContain('tags.ov.{');
  });

  it('la etiqueta se prueba como la escribe la gente, sin el #', () => {
    const filtro = filtroDeBusqueda('#melee')!;
    expect(filtro).toContain('"melee"');
    expect(filtro).toContain('"Melee"');
    expect(filtro).toContain('"MELEE"');
    expect(filtro).not.toContain('#');
  });

  it('las de varias palabras, con mayúscula en cada una', () => {
    expect(filtroDeBusqueda('daño explosivo')).toContain('"Daño Explosivo"');
  });

  it('da lo mismo que la app', () => {
    // El mismo resultado que filtroDeBusqueda en social_service.dart.
    expect(filtroDeBusqueda('#melee')).toBe(
      'title.ilike.*melee*,username.ilike.*melee*,tags.ov.{"melee","MELEE","Melee"}',
    );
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
