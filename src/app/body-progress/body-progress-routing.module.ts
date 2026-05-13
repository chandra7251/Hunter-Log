import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BodyProgressPage } from './body-progress.page';

const routes: Routes = [
  {
    path: '',
    component: BodyProgressPage,
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class BodyProgressPageRoutingModule {}
