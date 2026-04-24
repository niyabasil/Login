import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RotaService } from './rota.service';
import { RotaController } from './rota.controller';
import { Shift } from './entities/rota_shift.entity';
import { Location } from './entities/location.entity';
import { ShiftResident } from './entities/rota_shift_residents.entity';
import { RotaTimesheet } from './entities/rota_timesheet.entity';
import { User } from '../auth/entities/user.entity';
import { RotaOpenShiftClaim } from './entities/rota_open_shift_claims.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Shift,
      Location,
      ShiftResident,
      RotaTimesheet,
      User,
      RotaOpenShiftClaim
    ]),
  ],
  controllers: [RotaController],
  providers: [RotaService],
})
export class RotaModule {}
