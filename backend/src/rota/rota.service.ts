import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, Between } from 'typeorm';
import { ConfigService } from '@nestjs/config';

import { Shift } from './entities/rota_shift.entity';
import { RotaTimesheet } from './entities/rota_timesheet.entity';
import { Location } from './entities/location.entity';
import { User } from '../auth/entities/user.entity';
import { ShiftResident } from './entities/rota_shift_residents.entity';
import { RotaOpenShiftClaim } from './entities/rota_open_shift_claims.entity';

@Injectable()
export class RotaService {
  constructor(
    @InjectRepository(Shift)
    private readonly shiftRepo: Repository<Shift>,

    @InjectRepository(RotaTimesheet)
    private readonly timesheetRepo: Repository<RotaTimesheet>,

    @InjectRepository(Location)
    private readonly locationRepo: Repository<Location>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(ShiftResident)
    private readonly residentRepo: Repository<ShiftResident>,

    @InjectRepository(RotaOpenShiftClaim)
    private claimRepo: Repository<RotaOpenShiftClaim>,

    private readonly configService: ConfigService,
  ) {}

  private get defaultTimezone(): string {
    return this.configService.get<string>('DEFAULT_TIMEZONE') ?? 'UTC';
  }

  // /rota/shifts/mine

  async getMyShifts(
    userId: string,
    weekOffset: number,
    timezone: string,
  ) {
    if (isNaN(weekOffset)) {
      throw new BadRequestException('weekOffset is required and must be a number');
    }

    const tz = timezone || this.defaultTimezone;

    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) throw new BadRequestException('User not found');

    // WEEK CALC
    const now = new Date();
    const currentDay = now.getDay(); // 0 = Sunday
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;

    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset + weekOffset * 7);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const weekStart = monday.toISOString().split('T')[0];
    const weekEnd = sunday.toISOString().split('T')[0];

    // FETCH SHIFTS
    const shifts = await this.shiftRepo.find({
      where: {
        user_id: userId,
        week_start_date: weekStart,
      },
      relations: ['location', 'residents'],
    });

    // TOTAL HOURS
    const totalHours = shifts.reduce(
      (sum, s) => sum + Number(s.duration_hours || 0),
      0,
    );

    // GROUP BY DAY
    const daysMap: any = {};

    for (const shift of shifts) {
      const date = new Date(shift.start_time).toLocaleDateString('en-CA', { timeZone: tz });
      const dateObj = new Date(date);

      // OPEN SHIFT CHECK
      const openShiftCount = await this.shiftRepo.count({
        where: {
          status: 'open',
          user_id: IsNull(),
          week_start_date: weekStart,
          start_time: Between(
            new Date(date + 'T00:00:00Z'),
            new Date(date + 'T23:59:59Z'),
          ),
        },
      });

      const residents = await this.residentRepo.find({
        where: { shift_id: shift.id },
      });

      const timesheet = await this.timesheetRepo.findOne({
        where: { shift_id: shift.id, user_id: userId },
      });

      // CLOCK STATUS
      let clockInStatus = 'not_started';

      if (timesheet) {
        if (timesheet.clocked_out_at) {
          clockInStatus = 'completed';
        } else {
          clockInStatus = 'clocked_in';
        }
      }

      const isClockOutAvailable = !!timesheet;

      const nowTime = new Date().getTime();
      const startTime = new Date(shift.start_time).getTime();

      const isToday =
        new Date().toDateString() ===
        new Date(shift.start_time).toDateString();

      const isClockInAvailable =
        isToday &&
        nowTime >= startTime - 30 * 60 * 1000 &&
        nowTime <= startTime + 30 * 60 * 1000;

      // DISTANCE
      let distanceKm: number | null = null;

      if (
        user.home_latitude &&
        user.home_longitude &&
        shift.location
      ) {
        distanceKm =
          this.calculateDistance(
            user.home_latitude,
            user.home_longitude,
            shift.location.latitude,
            shift.location.longitude,
          ) / 1000;

        distanceKm = Number((distanceKm).toFixed(1));
      }

      // BUILD SHIFT
      daysMap[date] = {
        date,
        dayName: dateObj.toLocaleDateString('en-US', {
          weekday: 'long',
        }),
        displayDate: dateObj.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        hasOpenShifts: false,
        shift: {
          id: shift.id,
          type: shift.type,
          typeLabel: shift.type_label,
          accentColour: shift.accent_colour,
          status: shift.status,
          startTime: shift.start_time,
          endTime: shift.end_time,
          durationHours: Number(shift.duration_hours),
          displayTimeRange: this.formatTimeRange(
            shift.start_time,
            shift.end_time,
            tz,
          ),
          location: {
            id: shift.location.id,
            name: shift.location.name,
            fullAddress: shift.location.full_address,
            latitude: shift.location.latitude,
            longitude: shift.location.longitude,
          },
          distanceKm,
          residents: residents.map((r) => ({
            id: r.resident_id,
            displayName: r.display_name,
            fullName: r.full_name,
          })),
          groupLabel: shift.group_label,
          residentIcon: shift.resident_icon,
          notes: shift.notes,
          isClockInAvailable,
          isClockOutAvailable,
          clockInStatus,
        },
      };
    }

    // ADD OPEN SHIFT DAYS (NO USER SHIFT)
    const openShifts = await this.shiftRepo.find({
      where: {
        status: 'open',
        user_id: IsNull(),
        week_start_date: weekStart,
      },
    });

    for (const os of openShifts) {
      const dateStr = new Date(os.start_time).toLocaleDateString('en-CA', { timeZone: tz });

      // check if already exists (user already has shift that day)
      if (!daysMap[dateStr]) {
        const dateObj = new Date(dateStr);

        daysMap[dateStr] = {
          date: dateStr,
          dayName: dateObj.toLocaleDateString('en-US', {
            weekday: 'long',
          }),
          displayDate: dateObj.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          }),
          hasOpenShifts: true,
          shift: null,
        };
      }
    }

    const days = Object.values(daysMap);

    return {
      weekStart,
      weekEnd,
      totalHours,
      contractedHours: Number(user.contracted_hours_week),
      days,
      meta: {
        cachedAt: new Date().toISOString(),
        isOfflineCache: false,
      },
    };
  }

  // /rota/shifts/open
  async getOpenShifts(query: any, userId: string, timezone: string) {
    const tz = timezone || this.defaultTimezone;
    const today = new Date();

    const fromDate = query.from
      ? new Date(query.from)
      : new Date(today.setHours(0, 0, 0, 0));

    const toDate = query.to
      ? new Date(query.to)
      : new Date(new Date().setDate(new Date().getDate() + 30));

    const qb = this.shiftRepo
      .createQueryBuilder('shift')
      .leftJoinAndSelect('shift.location', 'location')
      .where('shift.user_id IS NULL')
      .andWhere('shift.status = :status', { status: 'open' })
      .andWhere('shift.start_time BETWEEN :from AND :to', {
        from: fromDate,
        to: toDate,
      });

    if (query.locationId) {
      qb.andWhere('shift.location_id = :locationId', {
        locationId: query.locationId,
      });
    }

    if (query.shiftType) {
      qb.andWhere('shift.type = :shiftType', {
        shiftType: query.shiftType,
      });
    }

    const shifts = await qb.getMany();

    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    const result: any[] = [];

    for (const shift of shifts) {
      // DISTANCE
      let distanceKm: number | null = null;

      if (
        user?.home_latitude &&
        user?.home_longitude &&
        shift.location
      ) {
        distanceKm =
          this.calculateDistance(
            user.home_latitude,
            user.home_longitude,
            shift.location.latitude,
            shift.location.longitude,
          ) / 1000;

        distanceKm = Number((distanceKm).toFixed(1));
      }

      // applicant count
      const applicantCount = await this.claimRepo.count({
        where: { shift_id: shift.id },
      });

      // current user claim
      const myClaim = await this.claimRepo.findOne({
        where: {
          shift_id: shift.id,
          user_id: userId,
        },
      });

      const myClaimStatus = myClaim ? myClaim.status : null;

      result.push({
        id: shift.id,
        type: shift.type,
        typeLabel: shift.type_label,
        accentColour: shift.accent_colour,
        date: new Date(shift.start_time).toLocaleDateString('en-CA', { timeZone: tz }),
        displayTimeRange: this.formatTimeRange(
          shift.start_time,
          shift.end_time,
          tz,
        ),
        durationHours: Number(shift.duration_hours),
        location: {
          id: shift.location.id,
          name: shift.location.name,
        },
        distanceKm,
        claimDeadline: shift.claim_deadline
          ? new Date(shift.claim_deadline).toISOString()
          : null,
        applicantCount,
        myClaimStatus,
      });
    }

    return {
      total: result.length,
      shifts: result,
    };
  }

  // /rota/shifts/:shiftId/clockin
  async clockIn(
    shiftId: string,
    userId: string,
    body: {
      latitude: number;
      longitude: number;
      accuracy: number;
      deviceId: string;
      clientTimestamp: string;
      isOfflineSync?: boolean;
    },
  ) {
    // GET SHIFT
    const shift = await this.shiftRepo.findOne({
      where: { id: shiftId, user_id: userId },
      relations: ['location'],
    });

    if (!shift) {
      throw new Error('Shift not found or not assigned to user');
    }

    // CALCULATE DISTANCE
    const distanceMetres = this.calculateDistance(
      body.latitude,
      body.longitude,
      shift.location.latitude,
      shift.location.longitude,
    );

    // GEOFENCE CHECK
    const isWithinGeofence =
      distanceMetres <= shift.location.geofence_radius_m;

    // LATE CALCULATION
    const shiftStart = new Date(shift.start_time);
    const clockInTime = new Date(body.clientTimestamp);

    const diffMs = clockInTime.getTime() - shiftStart.getTime();
    const minutesLate = Math.max(0, Math.floor(diffMs / 60000));

    const isLate =
      minutesLate > shift.location.late_threshold_mins;

    // ACCURACY FLAG
    const accuracyFlagged = body.accuracy > 100;

    // REMOTE CLOCK-IN
    const isRemoteClockIn = !isWithinGeofence;

    // Prevent duplicate clock-in
    const existing = await this.timesheetRepo.findOne({
      where: {
        shift_id: shiftId,
        user_id: userId,
        clocked_out_at: IsNull(),
      },
    });

    if (existing) {
      throw new BadRequestException('Already clocked in');
    }

    // CREATE TIMESHEET
    const timesheet = this.timesheetRepo.create({
      shift_id: shift.id,
      user_id: userId,
      location_id: shift.location.id,

      clocked_in_at: new Date(body.clientTimestamp),
      clocked_in_server_at: new Date(),

      clock_in_lat: body.latitude,
      clock_in_lng: body.longitude,
      clock_in_accuracy_m: body.accuracy,

      distance_metres: distanceMetres,
      is_within_geofence: isWithinGeofence,
      is_remote_clock_in: isRemoteClockIn,
      accuracy_flagged: accuracyFlagged,

      is_late: isLate,
      minutes_late: minutesLate,

      device_id: body.deviceId,
      is_offline_sync: body.isOfflineSync || false,
    });

    const saved = await this.timesheetRepo.save(timesheet);

    // RESPONSE
    return {
      timesheetId: saved.id,
      clockedInAt: new Date(saved.clocked_in_at).toISOString(),
      distanceMetres: Math.round(distanceMetres),
      isWithinGeofence,
      isLate,
      minutesLate,
      isRemoteClockIn,
      accuracyFlagged,
    };
  }

  // /rota/timesheets/:id/clockout
  async clockOut(
    timesheetId: string,
    userId: string,
    body: {
      clientTimestamp: string;
      latitude?: number;
      longitude?: number;
      accuracy?: number;
      isOfflineSync?: boolean;
    },
  ) {
    // GET TIMESHEET
    const ts = await this.timesheetRepo.findOne({
      where: { id: timesheetId, user_id: userId },
    });

    if (!ts) {
      throw new BadRequestException('Timesheet not found');
    }

    // PREVENT DUPLICATE CLOCK-OUT
    if (ts.clocked_out_at) {
      throw new BadRequestException('Already clocked out');
    }

    // SET CLOCK-OUT TIMES
    const clockOutTime = body.clientTimestamp
      ? new Date(body.clientTimestamp)
      : new Date();

    ts.clocked_out_at = clockOutTime;
    ts.clocked_out_server_at = new Date();

    // OPTIONAL GPS DATA
    if (body.latitude) ts.clock_out_lat = body.latitude;
    if (body.longitude) ts.clock_out_lng = body.longitude;
    if (body.accuracy) ts.clock_out_accuracy_m = body.accuracy;

    ts.is_offline_sync = body.isOfflineSync || false;

    // CALCULATE HOURS WORKED
    const diffMs =
      new Date(ts.clocked_out_at).getTime() -
      new Date(ts.clocked_in_at).getTime();

    const hoursWorked = diffMs / (1000 * 60 * 60);

    ts.hours_worked = Number(hoursWorked.toFixed(2));

    // SAVE
    const saved = await this.timesheetRepo.save(ts);

    // RESPONSE
    return {
      timesheetId: saved.id,
      clockedInAt: new Date(saved.clocked_in_at).toISOString(),
      clockedOutAt: new Date(saved.clocked_out_at).toISOString(),
      hoursWorked: saved.hours_worked,
      status: 'pending_approval',
    };
  }

  // HELPERS

  // Time format
  private formatTimeRange(start: Date | string, end: Date | string, tz: string) {
    const startTime = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    }).format(typeof start === 'string' ? new Date(start) : start);

    const endTime = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    }).format(typeof end === 'string' ? new Date(end) : end);

    return `${startTime} - ${endTime}`;
  }

  // Distance calculator using Haversine formula
  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371000;
    const toRad = (v: number) => (v * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }
}