import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, OneToMany, JoinColumn, } from 'typeorm';
import { Location } from './location.entity';
import { User } from '../../auth/entities/user.entity';
import { RotaTimesheet } from './rota_timesheet.entity';
import { ShiftResident } from './rota_shift_residents.entity';
import { RotaOpenShiftClaim } from './rota_open_shift_claims.entity';

@Entity('rota_shifts')
export class Shift {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  location_id!: string;

  @Column({ type: 'uuid', nullable: true })
  user_id!: string;

  @Column()
  type!: string;

  @Column()
  type_label!: string;

  @Column()
  accent_colour!: string;

  @Column({ default: 'draft' })
  status!: string;

  @Column({ type: 'timestamptz' })
  start_time!: Date;

  @Column({ type: 'timestamptz' })
  end_time!: Date;

  @Column({ type: 'numeric', precision: 4, scale: 2 })
  duration_hours!: number;

  @Column({ nullable: true })
  notes!: string;

  @Column({ nullable: true })
  group_label!: string;

  @Column({ default: 'person' })
  resident_icon!: string;

  @Column({ type: 'timestamptz', nullable: true })
  claim_deadline!: Date;

  @Column({ default: false })
  auto_approve!: boolean;

  @Column({ type: 'date' })
  week_start_date!: string;

  @Column({ type: 'timestamptz', nullable: true })
  published_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  cancelled_at!: Date;

  @Column({ type: 'uuid' })
  created_by!: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  updated_at!: Date;

  // RELATIONS

  // Location
  @ManyToOne(() => Location, (location) => location.shifts)
  @JoinColumn({ name: 'location_id' })
  location!: Location;

  // Employee (User)
  @ManyToOne(() => User, (user) => user.shifts)
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy!: User;

  // Timesheets
  @OneToMany(() => RotaTimesheet, (ts) => ts.shift)
  timesheets!: RotaTimesheet[];

  //Residents
  @OneToMany(() => ShiftResident, (sr) => sr.shift)
  residents!: ShiftResident[];

  @OneToMany(() => RotaOpenShiftClaim, (claim) => claim.shift)
  claims!: RotaOpenShiftClaim[];
}
