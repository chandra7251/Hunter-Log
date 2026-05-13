import { Component, OnDestroy, NgZone } from '@angular/core';
import { Subscription } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { DatabaseService } from './core/services/database.service';

// Pages that SHOULD show the bottom navbar
const NAV_ROUTES = ['/dashboard', '/exercises', '/achievements', '/profile', '/body-progress'];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnDestroy {
  isDbReady = false;
  showNav = false;

  private sub!: Subscription;
  private routerSub!: Subscription;

  constructor(
    private dbService: DatabaseService,
    public router: Router,
    private zone: NgZone
  ) {
    this.initApp();

    // Show/hide navbar based on current route
    this.routerSub = this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        const url = event.urlAfterRedirects;
        this.zone.run(() => {
          this.showNav = NAV_ROUTES.some(r => url.startsWith(r));
        });
      }
    });
  }

  async initApp() {
    const MIN_LOADING_MS = 2000; // minimum splash time for UX comfort
    const startTime = Date.now();

    // Safety timeout: if DB init takes > 10s, unblock UI anyway
    const timeout = setTimeout(() => {
      if (!this.isDbReady) {
        console.warn('[App] DB init timeout — unblocking UI');
        this.zone.run(() => { this.isDbReady = true; });
      }
    }, 10000);

    this.sub = this.dbService.isReady$.subscribe(ready => {
      if (ready) {
        clearTimeout(timeout);
        // Wait for minimum display time before hiding splash
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, MIN_LOADING_MS - elapsed);
        setTimeout(() => {
          this.zone.run(() => { this.isDbReady = true; });
        }, remaining);
      }
    });
    await this.dbService.initializeDatabase();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.routerSub?.unsubscribe();
  }
}
