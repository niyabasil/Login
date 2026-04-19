import { Injectable, BadRequestException } from '@nestjs/common';
import { pool } from '../db';

@Injectable()
export class RotaService {

  async getMyShifts(userId: number, weekOffset: number, timezone: string) {
    const { start, end } = this.getWeekRange(weekOffset);

    // Get user (home location + contracted hours)
    const userResult = await pool.query(
      `SELECT latitude, longitude, contracted_hours FROM users WHERE id = $1`,
      [userId]
    );
    const user = userResult.rows[0];

    // Get assigned shifts
    const result = await pool.query(
      `SELECT 
        s.*, 
        l.name as location_name,
        l.full_address,
        l.latitude,
        l.longitude,
        r.full_name
       FROM shifts s
       LEFT JOIN locations l ON l.id = s.location_id
       LEFT JOIN residents r ON r.id = s.resident_id
       WHERE s.employee_id = $1
       AND s.start_time BETWEEN $2 AND $3
       ORDER BY s.start_time ASC`,
      [userId, start, end]
    );

    // Open shifts
    const openShiftResult = await pool.query(
      `SELECT DATE(start_time) as date
       FROM shifts
       WHERE employee_id IS NULL`
    );

    const openShiftDates = new Set(
      openShiftResult.rows.map(r =>
        new Date(r.date).toISOString().split('T')[0]
      )
    );

    // Total hours
    const totalHours = result.rows.reduce(
      (sum, row) => sum + (row.duration_hours || 0),
      0
    );

    const daysMap = {};

    result.rows.forEach(row => {
      const date = this.formatDate(new Date(row.start_time));
      const dateObj = new Date(date);
      const dayNum = dateObj.getDate();

      const distanceKm = this.calculateDistance(
        user?.latitude,
        user?.longitude,
        row.latitude,
        row.longitude
      );

      daysMap[date] = {
        date,
        dayName: dateObj.toLocaleDateString('en-US', { weekday: 'long' }),
        displayDate: `${dateObj.toLocaleDateString('en-US', { month: 'short' })} ${dayNum}${this.getOrdinal(dayNum)}`,
        hasOpenShifts: openShiftDates.has(date),

        shift: {
          id: `shft_${row.id}`,
          type: row.shift_type,
          typeLabel: this.formatShiftType(row.shift_type),
          accentColour: this.getAccentColour(row.shift_type),
          status: row.status,

          startTime: row.start_time,
          endTime: row.end_time,
          durationHours: row.duration_hours,

          displayTimeRange: this.formatTimeRange(row.start_time, row.end_time),

          location: {
            id: `loc_${row.location_id}`,
            name: row.location_name,
            fullAddress: row.full_address,
            latitude: row.latitude,
            longitude: row.longitude,
          },

          distanceKm,

          residents: [
            {
              id: `res_${row.resident_id}`,
              displayName: this.getInitials(row.full_name),
              fullName: row.full_name,
            },
          ],

          groupLabel: row.group_label || null,
          residentIcon: row.group_label ? 'group' : 'person',
          notes: row.notes || null,

          isClockInAvailable: this.isClockInAvailable(row.start_time),
          isClockOutAvailable: false,
          clockInStatus: 'not_started',
        },
      };
    });

    // Build days array
    const daysArray: any[] = [];
    let current = new Date(start);

    while (current <= end) {
      const dateStr = this.formatDate(current);
      const dateObj = new Date(dateStr);
      const dayNum = dateObj.getDate();

      if (daysMap[dateStr]) {
        daysArray.push(daysMap[dateStr]);
      } else if (openShiftDates.has(dateStr)) {
        daysArray.push({
          date: dateStr,
          dayName: dateObj.toLocaleDateString('en-US', { weekday: 'long' }),
          displayDate: `${dateObj.toLocaleDateString('en-US', { month: 'short' })} ${dayNum}${this.getOrdinal(dayNum)}`,
          hasOpenShifts: true,
          shift: null,
        });
      }

      current.setDate(current.getDate() + 1);
    }

    return {
      weekStart: this.formatDate(start),
      weekEnd: this.formatDate(end),
      totalHours,
      contractedHours: user?.contracted_hours || 0,
      days: daysArray,
      meta: {
        cachedAt: new Date().toISOString(),
        isOfflineCache: false,
      },
    };
  }

  async getOpenShifts(userId: number, query: any) {

    const values: any[] = [];
    let where = `WHERE s.employee_id IS NULL`;

    console.log('QUERY PARAMS:', query);
    console.log('VALUES:', values);

    // Filters
    if (query.from) {
      values.push(query.from);
      where += ` AND s.start_time >= $${values.length}`;
    }

    if (query.to) {
      values.push(query.to);
      where += ` AND s.start_time <= $${values.length}`;
    }

    if (query.locationId && !isNaN(Number(query.locationId))) {
      values.push(Number(query.locationId));
      where += ` AND s.location_id = $${values.length}`;
    }

    if (query.shiftType) {
      values.push(query.shiftType);
      where += ` AND s.shift_type = $${values.length}`;
    }

    // Get user home location
    const userResult = await pool.query(
      `SELECT latitude, longitude FROM users WHERE id = $1`,
      [userId]
    );
    const user = userResult.rows[0];

    // Main query
    const result = await pool.query(
      `SELECT 
        s.*,
        l.name as location_name,
        l.latitude,
        l.longitude,
        l.full_address
      FROM shifts s
      LEFT JOIN locations l ON l.id = s.location_id
      ${where}
      ORDER BY s.start_time ASC`,
      values
    );

    const shifts: any[] = [];

    for (const row of result.rows) {

      // distance
      const distanceKm = this.calculateDistance(
        user?.latitude,
        user?.longitude,
        row.latitude,
        row.longitude
      );

      shifts.push({
        id: `shft_open_${row.id}`,
        type: row.shift_type,
        typeLabel: this.formatShiftType(row.shift_type),
        accentColour: this.getAccentColour(row.shift_type),

        date: this.formatDate(new Date(row.start_time)),

        displayTimeRange: this.formatTimeRange(row.start_time, row.end_time),

        durationHours: row.duration_hours,

        location: {
          id: `loc_${row.location_id}`,
          name: row.location_name,
        },

        distanceKm,

        claimDeadline: row.claim_deadline || null,

        applicantCount: 0,
        myClaimStatus: null,
      });
    }

    return {
      total: shifts.length,
      shifts,
    };
  }


  async clockIn(userId: number, shiftId: number, body: any) {

      const {
        latitude,
        longitude,
        accuracy,
        deviceId,
        clientTimestamp,
      } = body;

      // Get shift + location
      const shiftResult = await pool.query(
        `SELECT s.*, l.latitude as loc_lat, l.longitude as loc_lng
        FROM shifts s
        LEFT JOIN locations l ON l.id = s.location_id
        WHERE s.id = $1`,
        [shiftId]
      );

      if (shiftResult.rows.length === 0) {
        throw new BadRequestException('Shift not found');
      }

      const shift = shiftResult.rows[0];

      // Check shift belongs to user
      if (shift.employee_id !== userId) {
        throw new BadRequestException('Not your shift');
      }

      // Prevent duplicate clock-in
      const existing = await pool.query(
        `SELECT * FROM rota_timesheets 
        WHERE shift_id = $1 AND user_id = $2`,
        [shiftId, userId]
      );

      if (existing.rows.length > 0) {
        throw new BadRequestException('Already clocked in');
      }

      // Calculate distance (KM → metres)
      const distanceKm = this.calculateDistance(
        latitude,
        longitude,
        shift.loc_lat,
        shift.loc_lng
      );

      const distanceMetres = distanceKm ? Math.round(distanceKm * 1000) : null;

      // Geofence (200m)
      const isWithinGeofence = distanceMetres !== null && distanceMetres <= 200;

      // Late calculation
      const shiftStart = new Date(shift.start_time);
      const clockInTime = new Date(clientTimestamp);

      let isLate = false;
      let minutesLate = 0;

      if (clockInTime > shiftStart) {
        isLate = true;
        minutesLate = Math.floor(
          (clockInTime.getTime() - shiftStart.getTime()) / 60000
        );
      }

      // Remote clock-in
      const isRemoteClockIn = !isWithinGeofence;

      // Accuracy flag
      const accuracyFlagged = accuracy > 100;

      // Insert timesheet
      const insertResult = await pool.query(
        `INSERT INTO rota_timesheets (
          shift_id,
          user_id,
          clock_in_time,
          client_timestamp,
          latitude,
          longitude,
          accuracy,
          device_id,
          distance_metres,
          is_within_geofence,
          is_late,
          minutes_late,
          is_remote_clockin,
          accuracy_flagged
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *`,
        [
          shiftId,
          userId,
          clockInTime,
          clientTimestamp,
          latitude,
          longitude,
          accuracy,
          deviceId,
          distanceMetres,
          isWithinGeofence,
          isLate,
          minutesLate,
          isRemoteClockIn,
          accuracyFlagged,
        ]
      );

      const ts = insertResult.rows[0];

      // Response
      return {
        timesheetId: `ts_${ts.id}`,
        clockedInAt: ts.clock_in_time,
        distanceMetres,
        isWithinGeofence,
        isLate,
        minutesLate,
        isRemoteClockIn,
        accuracyFlagged,
      };
    }

    async clockOut(userId: number, timesheetId: number, body: any) {

        const {
          clientTimestamp,
          latitude,
          longitude,
          accuracy,
        } = body;

        // Get timesheet
        const result = await pool.query(
          `SELECT * FROM rota_timesheets WHERE id = $1`,
          [timesheetId]
        );

        if (result.rows.length === 0) {
          throw new BadRequestException('Timesheet not found');
        }

        const ts = result.rows[0];

        // Check ownership
        if (ts.user_id !== userId) {
          throw new BadRequestException('Not your timesheet');
        }

        // Prevent duplicate clock-out
        if (ts.clock_out_time) {
          throw new BadRequestException('Already clocked out');
        }

        // Calculate hours worked
        const clockInTime = new Date(ts.clock_in_time);
        const clockOutTime = new Date(clientTimestamp);

        const hoursWorked =
          (clockOutTime.getTime() - clockInTime.getTime()) /
          (1000 * 60 * 60);

        // Update timesheet
        const updateResult = await pool.query(
          `UPDATE rota_timesheets
          SET 
            clock_out_time = $1,
            clock_out_latitude = $2,
            clock_out_longitude = $3,
            clock_out_accuracy = $4,
            hours_worked = $5,
            status = 'pending_approval'
          WHERE id = $6
          RETURNING *`,
          [
            clockOutTime,
            latitude || null,
            longitude || null,
            accuracy || null,
            hoursWorked,
            timesheetId,
          ]
        );

        const updated = updateResult.rows[0];

        // Response
        return {
          timesheetId: `ts_${updated.id}`,
          clockedInAt: updated.clock_in_time,
          clockedOutAt: updated.clock_out_time,
          hoursWorked: Number(hoursWorked.toFixed(2)),
          status: updated.status,
        };
      }

  // Helper functions

  formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  formatTimeRange(start: string, end: string) {
    return `${new Date(start).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })} – ${new Date(end).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })}`;
  }

  isClockInAvailable(startTime: string) {
    const now = new Date();
    const start = new Date(startTime);

    const diff = (start.getTime() - now.getTime()) / (1000 * 60);

    return diff <= 30 && diff >= -30;
  }

  getWeekRange(offset: number) {
    const today = new Date();
    const day = today.getDay();

    const diffToMonday = day === 0 ? -6 : 1 - day;

    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday + offset * 7);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    monday.setHours(0, 0, 0, 0);
    sunday.setHours(23, 59, 59, 999);

    return { start: monday, end: sunday };
  }

  getOrdinal(day: number) {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }

  formatShiftType(type: string) {
    const map = {
      sleeping_night_1to1: '1:1 Sleeping Night',
      day_support: 'Day Support Shift',
    };
    return map[type] || type;
  }

  getAccentColour(type: string) {
    const map = {
      sleeping_night_1to1: '#3b93f3',
      day_support: '#F5A623',
    };
    return map[type] || '#3b93f3';
  }

  getInitials(name: string) {
    if (!name) return '';
    return name.split(' ').map(n => n[0]).join('.') + '.';
  }

  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;

    const R = 6371;
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(this.deg2rad(lat1)) *
      Math.cos(this.deg2rad(lat2)) *
      Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  deg2rad(deg: number) {
    return deg * (Math.PI / 180);
  }
}