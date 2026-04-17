import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { FaqModule } from './faq/faq.module';
import { RotaModule } from './rota/rota.module';

@Module({
  imports: [AuthModule, FaqModule, RotaModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
