import { esLaNovedad, novedadDelEnlace, novedadSlug, novedadUrl } from './novedad-link';

describe('enlaces de novedades', () => {
  const t4 = { id: '8ea3a7ee-2df3-4b29-87bd-6beba6a6e5e7', title: 'La 4ª Temporada ya está aquí — Vals de Rosas y Ceniza' };
  const barbaro = { id: '2589873f-d156-402d-a880-1fbc90ffaba8', title: 'El Grimorio — El Bárbaro' };

  it('arma la misma dirección que ya usaba la web', () => {
    expect(novedadSlug(t4.title, t4.id)).toBe('la-4-temporada-ya-esta-aqui-vals-de-rosas-y-ceniza-8ea3a7ee');
    expect(novedadUrl(barbaro)).toBe(
      'https://alvaro219.github.io/lacodiciadelsabioweb/novedades/el-grimorio-el-barbaro-2589873f',
    );
  });

  it('reconoce la novedad aunque haya cambiado el título, por el principio de su id', () => {
    expect(esLaNovedad('la-4-temporada-ya-esta-aqui-vals-de-rosas-y-ceniza-8ea3a7ee', t4)).toBe(true);
    expect(esLaNovedad('un-titulo-viejo-8ea3a7ee', t4)).toBe(true);
    expect(esLaNovedad(t4.id, t4)).toBe(true);
    expect(esLaNovedad('el-grimorio-el-barbaro-2589873f', t4)).toBe(false);
  });

  it('dice a qué novedad lleva el enlace de una alerta', () => {
    const lista = [t4, barbaro];
    expect(novedadDelEnlace(novedadUrl(barbaro), lista)).toBe(barbaro);
    expect(novedadDelEnlace('https://alvaro219.github.io/lacodiciadelsabioweb/', lista)).toBeUndefined();
    expect(novedadDelEnlace(null, lista)).toBeUndefined();
  });
});
