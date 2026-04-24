import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn, } from 'typeorm';
import { Shift } from './rota_shift.entity';

@Entity('rota_shift_residents')
export class ShiftResident {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  shift_id!: string;

  @Column({ type: 'uuid' })
  resident_id!: string;

  @Column()
  display_name!: string;

  @Column()
  full_name!: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  // RELATIONS

  @ManyToOne(() => Shift, (shift) => shift.residents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'shift_id' })
  shift!: Shift;
}
