import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { RestTimerPage } from './rest-timer.page';

const routes: Routes = [{ path: '', component: RestTimerPage }];

@NgModule({
  imports: [CommonModule, IonicModule, RouterModule.forChild(routes)],
  declarations: [RestTimerPage],
})
export class RestTimerPageModule {}
