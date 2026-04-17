import { Injectable } from '@nestjs/common';
import { pool } from '../db';
import { BadRequestException } from '@nestjs/common';

@Injectable()
export class RotaService {
  async getMyShifts(userId: number, weekOffset: number, timezone: string) {
    const { start, end } = this.getWeekRange(weekOffset);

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

    // Get open shifts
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

    // Map shifts by date
    const daysMap = {};

    result.rows.forEach(row => {
      const date = this.formatDate(new Date(row.start_time));
      const dateObj = new Date(date);
      const dayNum = dateObj.getDate();

      daysMap[date] = {
        date,
        dayName: dateObj.toLocaleDateString('en-US', { weekday: 'long' }),
        displayDate: `${dateObj.toLocaleDateString('en-US', {
          month: 'short',
        })} ${dayNum}${this.getOrdinal(dayNum)}`,
        hasOpenShifts: false,
        shift: {
          id: `shft_${row.id}`,
          type: row.shift_type,
          typeLabel: this.formatShiftType(row.shift_type),
          accentColour: this.getAccentColour(row.shift_type),
          status: row.status,
          startTime: row.start_time,
          endTime: row.end_time,
          durationHours: row.duration_hours,

          displayTimeRange: `${new Date(row.start_time).toLocaleTimeString(
            'en-US',
            { hour: 'numeric', minute: '2-digit', hour12: true }
          )} – ${new Date(row.end_time).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          })}`,

          location: {
            id: `loc_${row.location_id}`,
            name: row.location_name,
            fullAddress: row.full_address,
            latitude: row.latitude,
            longitude: row.longitude,
          },

          distanceKm: row.shift,

          residents: [
            {
              id: `res_${row.resident_id}`,
              displayName: this.getInitials(row.full_name),
              fullName: row.full_name,
            },
          ],

          groupLabel: null,
          residentIcon: 'person',
          notes: null,

          isClockInAvailable: false,
          isClockOutAvailable: false,
          clockInStatus: 'not_started',
        },
      };
    });

    // Generate full week (Mon → Sun)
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
          displayDate: `${dateObj.toLocaleDateString('en-US', {
            month: 'short',
          })} ${dayNum}${this.getOrdinal(dayNum)}`,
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
      contractedHours: 37.5,
      days: daysArray,
      meta: {
        cachedAt: new Date().toISOString(),
        isOfflineCache: false,
      },
    };
  }

  async clockIn(shiftId: string, body: any, userId: number) {
    const shiftIdNum = parseInt(shiftId.replace('shft_', ''));

    const shiftResult = await pool.query(
      `SELECT s.*, l.latitude, l.longitude
      FROM shifts s
      LEFT JOIN locations l ON l.id = s.location_id
      WHERE s.id = $1 AND s.employee_id = $2`,
      [shiftIdNum, userId]
      );

      const shift = shiftResult.rows[0];

      if (!shift) {
        throw new BadRequestException('Shift not found or unauthorized');
      }

      const existing = await pool.query(
        `SELECT id FROM rota_timesheets WHERE shift_id = $1 AND user_id = $2`,
        [shiftIdNum, userId]
      );

      if (existing.rows.length > 0) {
        throw new BadRequestException('Already clocked in for this shift');
      }

      const distanceMetres = this.calculateDistance(
        body.latitude,
        body.longitude,
        shift.latitude,
        shift.longitude
      ) * 1000;

      const isWithinGeofence = distanceMetres <= 200;

      const shiftStart = new Date(shift.start_time);
      const clockInTime = new Date(body.clientTimestamp);

      let isLate = false;
      let minutesLate = 0;

      if (clockInTime > shiftStart) {
        isLate = true;
        minutesLate = Math.floor((clockInTime.getTime() - shiftStart.getTime()) / 60000);
      }

      const accuracyFlagged = body.accuracy > 100;
      const isRemoteClockIn = !isWithinGeofence;

      const insertResult = await pool.query(
        `INSERT INTO rota_timesheets (
          shift_id, user_id, clock_in_time, client_timestamp,
          latitude, longitude, accuracy, device_id,
          distance_metres, is_within_geofence,
          is_late, minutes_late, is_remote_clockin, accuracy_flagged
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14
        ) RETURNING id`,
        [
          shiftIdNum,
          userId,
          new Date(),
          body.clientTimestamp,
          body.latitude,
          body.longitude,
          body.accuracy,
          body.deviceId,
          distanceMetres,
          isWithinGeofence,
          isLate,
          minutesLate,
          isRemoteClockIn,
          accuracyFlagged
        ]
      );

      return {
        timesheetId: `ts_${insertResult.rows[0].id}`,
        clockedInAt: new Date(body.clientTimestamp).toISOString(),
        distanceMetres: Math.round(distanceMetres),
        isWithinGeofence,
        isLate,
        minutesLate,
        isRemoteClockIn,
        accuracyFlagged,
      };
      
    }

  // Week calculation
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

  // Ordinal (1st, 2nd...)
  getOrdinal(day: number) {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }

  // Format shift type
  formatShiftType(type: string) {
    const map = {
      sleeping_night_1to1: '1:1 Sleeping Night',
      day_support: 'Day Support Shift',
    };

    return map[type] || type;
  }

  // Format date
  formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
  }

  // Accent colour based on shift type
  getAccentColour(type: string) {
  const map = {
    sleeping_night_1to1: '#3b93f3',
    day_support: '#F5A623',
  };

  return map[type] || '#3b93f3';
  }

  // Get initials
  getInitials(name: string) {
    if (!name) return '';
    return (
      name
        .split(' ')
        .map(n => n[0])
        .join('.') + '.'
    );
  }
  
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;

    const R = 6371;

    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // KM
  }

  deg2rad(deg: number) {
    return deg * (Math.PI / 180);
  }

}