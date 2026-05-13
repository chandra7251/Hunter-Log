import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { BodyProgressPage } from './body-progress.page';
import { BodyProgressPageRoutingModule } from './body-progress-routing.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule,
    BodyProgressPageRoutingModule
  ],
  declarations: [BodyProgressPage]
})
export class BodyProgressPageModule {}
