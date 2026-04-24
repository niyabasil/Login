import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Shift } from '../../rota/entities/rota_shift.entity';
import { RotaTimesheet } from '../../rota/entities/rota_timesheet.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  first_name!: string;

  @Column()
  last_name!: string;

  @Column()
  initials!: string;

  @Column({ default: 'employee' })
  role!: string;

  @Column({ nullable: true })
  avatar_url!: string;

  @Column()
  password_hash!: string;

  @Column({ type: 'numeric', precision: 4, scale: 1, default: 37.5 })
  contracted_hours_week!: number;

  @Column({ type: 'double precision', nullable: true })
  home_latitude!: number;

  @Column({ type: 'double precision', nullable: true })
  home_longitude!: number;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  updated_at!: Date;

  // RELATIONS

  // Assigned shifts
  @OneToMany(() => Shift, (shift) => shift.user)
  shifts!: Shift[];

  // Timesheets
  @OneToMany(() => RotaTimesheet, (ts) => ts.user)
  timesheets!: RotaTimesheet[];
}
