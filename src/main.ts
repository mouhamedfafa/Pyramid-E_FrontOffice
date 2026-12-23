// import 'zone.js';
// import { bootstrapApplication } from '@angular/platform-browser';
// import { appConfig } from './app/app.config';
// import { AppComponent } from './app/app.component';
// bootstrapApplication(AppComponent, appConfig)
//   .catch((err) => console.error(err));

// ...existing code...
import 'zone.js';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { AuthInterceptor } from './app/interceptors/interceptor';
import { environment } from './environments/environment';

// Seule l'instance de test (test.pyramide-e.com) signale « [TEST] » dans l'onglet : la prod garde le titre de index.html.
if (environment.instance === 'test') {
  document.title = '[TEST] ' + document.title;
}

bootstrapApplication(AppComponent, {
  ...appConfig,
  providers: [
    ...(appConfig?.providers ?? []),
    provideHttpClient(withInterceptors([AuthInterceptor]))
  ]
}).catch((err) => console.error(err));
