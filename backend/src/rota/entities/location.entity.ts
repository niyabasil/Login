import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Shift } from './rota_shift.entity';

@Entity('locations')
export class Location {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column()
  full_address!: string;

  @Column({ type: 'double precision' })
  latitude!: number;

  @Column({ type: 'double precision' })
  longitude!: number;

  @Column({ default: 200 })
  geofence_radius_m!: number;

  @Column({ default: 15 })
  late_threshold_mins!: number;

  @Column({ default: 2 })
  min_staff_night!: number;

  @Column({ default: 3 })
  min_staff_day!: number;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  updated_at!: Date;

  // RELATIONS

  @OneToMany(() => Shift, (shift) => shift.location)
  shifts!: Shift[];
}
