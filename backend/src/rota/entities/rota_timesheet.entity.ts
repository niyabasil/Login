import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn, } from 'typeorm';
import { Shift } from './rota_shift.entity';
import { User } from '../../auth/entities/user.entity';
import { Location } from './location.entity';

@Entity('rota_timesheets')
export class RotaTimesheet {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  shift_id!: string;

  @Column({ type: 'uuid' })
  user_id!: string;

  @Column({ type: 'uuid' })
  location_id!: string;

  @Column({ type: 'timestamptz' })
  clocked_in_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  clocked_in_server_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  clocked_out_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  clocked_out_server_at!: Date;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true })
  hours_worked!: number;

  @Column({ type: 'double precision', nullable: true })
  clock_in_lat!: number;

  @Column({ type: 'double precision', nullable: true })
  clock_in_lng!: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  clock_in_accuracy_m!: number;

  @Column({ type: 'double precision', nullable: true })
  clock_out_lat!: number;

  @Column({ type: 'double precision', nullable: true })
  clock_out_lng!: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  clock_out_accuracy_m!: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  distance_metres!: number;

  @Column({ default: false })
  is_within_geofence!: boolean;

  @Column({ default: false })
  is_remote_clock_in!: boolean;

  @Column({ default: false })
  is_offline_sync!: boolean;

  @Column({ default: false })
  accuracy_flagged!: boolean;

  @Column({ default: false })
  is_late!: boolean;

  @Column({ type: 'integer', default: 0 })
  minutes_late!: number;

  @Column({ nullable: true })
  device_id!: string;

  @Column({ type: 'uuid', nullable: true })
  override_approved_by!: string;

  @Column({ nullable: true })
  override_reason!: string;

  @Column({ default: 'pending' })
  approval_status!: string;

  @Column({ type: 'uuid', nullable: true })
  approved_by!: string;

  @Column({ type: 'timestamptz', nullable: true })
  approved_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  corrected_clock_in_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  corrected_clock_out_at!: Date;

  @Column({ nullable: true })
  correction_reason!: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  updated_at!: Date;

  // RELATIONS

  // Shift
  @ManyToOne(() => Shift, (shift) => shift.timesheets)
  @JoinColumn({ name: 'shift_id' })
  shift!: Shift;

  // User
  @ManyToOne(() => User, (user) => user.timesheets)
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => Location)
  @JoinColumn({ name: 'location_id' })
  location!: Location;
}
