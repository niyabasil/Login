import { Controller, Get, Param, Post, Query, Req, UseGuards, Body, Patch } from '@nestjs/common';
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
  clockIn(@Param('shiftId') shiftId: string, @Req() req, @Body() body) {
    return this.rotaService.clockIn(
      req.user.userId,
      Number(shiftId),
      body
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('shifts/open')
  getOpenShifts(@Req() req, @Query() query) {
    return this.rotaService.getOpenShifts(
      req.user.userId,
      query
    );
  }
  

  @UseGuards(AuthGuard('jwt'))
  @Patch('timesheets/:timesheetId/clockout')
  clockOut(
    @Param('timesheetId') timesheetId: string,
    @Req() req,
    @Body() body
  ) {
    return this.rotaService.clockOut(
      req.user.userId,
      Number(timesheetId),
      body
    );
  }
}