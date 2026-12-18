// La app tal y como se genera al compilar: una página HTML de verdad por cada
// ruta pública (app.routes.server.ts), para que Google lea su contenido.
import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { config } from './app/app.config.server';

const bootstrap = (context: BootstrapContext) => bootstrapApplication(App, config, context);

export default bootstrap;
