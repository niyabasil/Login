import { Controller, Get, Param, Post, Query, Req, UseGuards, Body, Patch, } from '@nestjs/common';
import { RotaService } from './rota.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('rota')
export class RotaController {
  constructor(private readonly rotaService: RotaService) {}

  // GET /rota/shifts/mine
  @UseGuards(AuthGuard('jwt'))
  @Get('shifts/mine')
  getMyShifts(
    @Req() req: any,
    @Query('weekOffset') weekOffset: number,
    @Query('timezone') timezone: string,
  ) {
    return this.rotaService.getMyShifts(
      req.user.userId,
      Number(weekOffset),
      timezone,
    );
  }

  // GET /rota/shifts/open
  @UseGuards(AuthGuard('jwt'))
  @Get('shifts/open')
  getOpenShifts(
    @Req() req: any,
    @Query() query: any,
    @Query('timezone') timezone: string,
  ) {
    return this.rotaService.getOpenShifts(
      query,
      req.user.userId,
      timezone,
    );
  }

  // POST /rota/shifts/:shiftId/clockin
  @UseGuards(AuthGuard('jwt'))
  @Post('shifts/:shiftId/clockin')
  clockIn(
    @Param('shiftId') shiftId: string,
    @Req() req: any,
    @Body() body: any,
  ) {
    return this.rotaService.clockIn(
      shiftId,
      req.user.userId,
      body,
    );
  }

  // PATCH /rota/timesheets/:timesheetId/clockout
  @UseGuards(AuthGuard('jwt'))
  @Patch('timesheets/:timesheetId/clockout')
  clockOut(
    @Param('timesheetId') timesheetId: string,
    @Req() req: any,
    @Body() body: any,
  ) {
    return this.rotaService.clockOut(
      timesheetId,
      req.user.userId,
      body,
    );
  }
}
