import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

// ── Production: suppress verbose logs to prevent data leakage via ADB ──────────
// console.error and console.warn are kept active for crash visibility.
if (environment.production) {
  console.log   = () => {};
  console.debug = () => {};
}

platformBrowserDynamic().bootstrapModule(AppModule)
  .catch(err => console.error('[Bootstrap] Fatal error:', err));
