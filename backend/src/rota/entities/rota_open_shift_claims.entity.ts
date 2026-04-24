import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, } from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Shift } from './rota_shift.entity';

@Entity('rota_open_shift_claims')
export class RotaOpenShiftClaim {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  shift_id!: string;

  @Column({ type: 'uuid' })
  user_id!: string;

  @Column({ default: 'pending' })
  status!: string; // pending | approved | declined | withdrawn

  @CreateDateColumn()
  claimed_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  resolved_at!: Date;

  @Column({ type: 'uuid', nullable: true })
  resolved_by!: string;

  @CreateDateColumn()
  created_at!: Date;

  // RELATIONS

  @ManyToOne(() => Shift, (shift) => shift.claims, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'shift_id' })
  shift!: Shift;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => User, {
    nullable: true,
  })
  @JoinColumn({ name: 'resolved_by' })
  resolvedByUser!: User;
}