import { Controller, Get, Param, Post, Query, Req, UseGuards, Body } from '@nestjs/common';
import { RotaService } from './rota.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('rota')
export class RotaController {
  constructor(private readonly rotaService: RotaService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get('shifts/mine')
  getMyShifts(
    @Req() req: any,
    @Query('weekOffset') weekOffset: number,
    @Query('timezone') timezone: string
  ) {
    return this.rotaService.getMyShifts(
      req.user.userId,
      Number(weekOffset),
      timezone
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('shifts/:shiftId/clockin')
  clockIn(
    @Param('shiftId') shiftId: string,
    @Body() body,
    @Req() req
  ) {
    return this.rotaService.clockIn(shiftId, body, req.user.userId);
  }
  
}