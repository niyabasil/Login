import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn, } from 'typeorm';
import { FaqGroup } from './faq_group.entity';

@Entity('faqs')
export class Faq {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  question!: string;

  @Column()
  answer!: string;

  @Column({ nullable: true })
  media_url!: string;

  @Column()
  group_id!: number;

  @ManyToOne(() => FaqGroup, (group) => group.faqs)
  @JoinColumn({ name: 'group_id' })
  group!: FaqGroup;
}
